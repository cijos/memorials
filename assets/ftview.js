// Family tree viewer controls: zoom (buttons, pinch, ctrl+wheel), fit to screen, compact, collapse/expand, full screen.
// Enhances every .ft chart on the page. Public pages run it on load; the admin calls window.ftEnhance(root) after rendering.
(() => {
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };
  const MIN = 0.15, MAX = 2.5, STEP = 1.2;
  const ICON = {
    minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>',
    fit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>',
    compact: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>',
    collapse: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14l5-5 5 5" /></svg>',
    expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" /></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg>',
    exit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M15 20v-5h5M9 20v-5H4" /></svg>',
  };

  function enhance(ft) {
    if (ft.dataset.ftv) return;
    ft.dataset.ftv = '1';
    const content = ft.firstElementChild;
    if (!content) return;

    // per-branch collapse toggles under every couple that has children
    ft.querySelectorAll('li').forEach(li => {
      const ul = li.querySelector(':scope > ul');
      const couple = li.querySelector(':scope > .ft-couple');
      if (!ul || !couple) return;
      const n = ul.querySelectorAll('.ft-card').length;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ft-tog';
      const sync = () => {
        const c = li.classList.contains('ft-closed');
        b.textContent = c ? `+${n}` : '−';
        b.setAttribute('aria-label', c ? `Show ${n} more` : 'Hide this branch');
        b.setAttribute('aria-expanded', String(!c));
      };
      b.onclick = e => { e.stopPropagation(); li.classList.toggle('ft-closed'); sync(); };
      b._sync = sync; sync();
      couple.append(b);
    });

    // toolbar
    const wrap = document.createElement('div');
    wrap.className = 'ftv';
    ft.before(wrap);
    const bar = document.createElement('div');
    bar.className = 'ftv-bar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Family tree view');
    bar.innerHTML = `
      <span class="ftv-grp"><button type="button" data-z="out" aria-label="Zoom out">${ICON.minus}</button><button type="button" data-z="reset" class="ftv-pct" aria-label="Reset zoom">100%</button><button type="button" data-z="in" aria-label="Zoom in">${ICON.plus}</button></span>
      <button type="button" data-a="fit">${ICON.fit}<span>Fit</span></button>
      <button type="button" data-a="compact" aria-pressed="false">${ICON.compact}<span>Compact</span></button>
      <button type="button" data-a="fold">${ICON.collapse}<span>Collapse all</span></button>
      <button type="button" data-a="full">${ICON.full}<span>Full screen</span></button>`;
    wrap.append(bar, ft);

    let zoom = 1;
    const pct = bar.querySelector('.ftv-pct');
    const isFull = () => wrap.classList.contains('ftv-full');
    function setZoom(z, keepCenter = true) {
      z = Math.min(MAX, Math.max(MIN, z));
      const cx = (ft.scrollLeft + ft.clientWidth / 2) / zoom, cy = (ft.scrollTop + ft.clientHeight / 2) / zoom;
      zoom = z;
      content.style.zoom = z;
      pct.textContent = `${Math.round(z * 100)}%`;
      if (keepCenter) { ft.scrollLeft = cx * z - ft.clientWidth / 2; ft.scrollTop = cy * z - ft.clientHeight / 2; }
    }
    function natural() {
      const old = content.style.zoom;
      content.style.zoom = 1;
      const w = content.scrollWidth, h = content.scrollHeight;
      content.style.zoom = old;
      return { w, h };
    }
    function fit() {
      const { w, h } = natural();
      const sw = (ft.clientWidth - 8) / w;
      const sh = isFull() ? (ft.clientHeight - 8) / h : Infinity;
      setZoom(Math.min(1, sw, sh), false);
      ft.scrollLeft = (ft.scrollWidth - ft.clientWidth) / 2;
      ft.scrollTop = 0;
    }
    function centerOnEgo() {
      const ego = ft.querySelector('.ego');
      if (!ego) { ft.scrollLeft = (ft.scrollWidth - ft.clientWidth) / 2; return; }
      const e = ego.getBoundingClientRect(), f = ft.getBoundingClientRect();
      ft.scrollLeft += e.left + e.width / 2 - (f.left + f.width / 2);
      if (isFull()) ft.scrollTop += e.top + e.height / 2 - (f.top + f.height / 2);
    }
    function setCompact(on) {
      ft.classList.toggle('ft-compact', on);
      bar.querySelector('[data-a=compact]').setAttribute('aria-pressed', String(on));
      store.set('ft-compact', on ? '1' : '0');
    }
    let folded = false;
    function setFold(on) {
      folded = on;
      ft.querySelectorAll('li').forEach(li => { if (li.querySelector(':scope > ul')) li.classList.toggle('ft-closed', on); });
      ft.querySelectorAll('.ft-tog').forEach(b => b._sync());
      ft.classList.toggle('ft-noanc', on);
      const b = bar.querySelector('[data-a=fold]');
      b.innerHTML = on ? `${ICON.expand}<span>Expand all</span>` : `${ICON.collapse}<span>Collapse all</span>`;
      requestAnimationFrame(centerOnEgo);
    }
    async function setFull(on) {
      const fsOK = wrap.requestFullscreen && document.fullscreenEnabled;
      if (on) {
        wrap.classList.add('ftv-full');
        document.documentElement.classList.add('ftv-lock');
        if (fsOK) { try { await wrap.requestFullscreen({ navigationUI: 'hide' }); } catch { /* fall back to window-filling overlay */ } }
      } else {
        if (document.fullscreenElement === wrap) { try { await document.exitFullscreen(); } catch { /* */ } }
        wrap.classList.remove('ftv-full');
        document.documentElement.classList.remove('ftv-lock');
      }
      const b = bar.querySelector('[data-a=full]');
      b.innerHTML = on ? `${ICON.exit}<span>Exit</span>` : `${ICON.full}<span>Full screen</span>`;
      requestAnimationFrame(() => (on ? fit() : (setZoom(Math.min(zoom, 1), false), centerOnEgo())));
    }
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && isFull()) setFull(false); });
    wrap.addEventListener('keydown', e => { if (e.key === 'Escape' && isFull()) setFull(false); });

    bar.onclick = e => {
      const z = e.target.closest('[data-z]')?.dataset.z, a = e.target.closest('[data-a]')?.dataset.a;
      if (z === 'in') setZoom(zoom * STEP);
      if (z === 'out') setZoom(zoom / STEP);
      if (z === 'reset') { setZoom(1, false); centerOnEgo(); }
      if (a === 'fit') fit();
      if (a === 'compact') { setCompact(!ft.classList.contains('ft-compact')); requestAnimationFrame(centerOnEgo); }
      if (a === 'fold') setFold(!folded);
      if (a === 'full') setFull(!isFull());
    };

    // ctrl/⌘ + wheel zoom (trackpad pinch on laptops sends this too)
    ft.addEventListener('wheel', e => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom(zoom * Math.exp(-e.deltaY / 300));
    }, { passive: false });
    // two-finger pinch inside the tree
    let pinch = null;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    ft.addEventListener('touchstart', e => { if (e.touches.length === 2) pinch = { d: dist(e.touches), z: zoom }; }, { passive: true });
    ft.addEventListener('touchmove', e => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      setZoom(pinch.z * dist(e.touches) / pinch.d);
    }, { passive: false });
    ft.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; });

    if (store.get('ft-compact') === '1') setCompact(true);
    requestAnimationFrame(centerOnEgo);
  }

  window.ftEnhance = (root = document) => root.querySelectorAll('.ft').forEach(enhance);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => window.ftEnhance());
  else window.ftEnhance();
})();
