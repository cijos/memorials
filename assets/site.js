(() => {
  const $ = s => document.querySelector(s);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };

  // theme toggle (remembers choice)
  $('#theme')?.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches;
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    store.set('mem-theme', next);
  });

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
    document.body.append(t); setTimeout(() => t.remove(), 2200);
  }

  // share
  $('#share')?.addEventListener('click', async () => {
    const data = { title: document.title, url: location.href.split('#')[0] };
    if (navigator.share) { try { await navigator.share(data); } catch { /* cancelled */ } return; }
    try { await navigator.clipboard.writeText(data.url); toast('Link copied'); }
    catch { prompt('Copy this link', data.url); }
  });

  // candle (remembered on this device only)
  const candle = $('#candle');
  if (candle) {
    const key = 'mem-candle:' + location.pathname;
    const setLit = lit => {
      candle.setAttribute('aria-pressed', String(lit));
      candle.querySelector('.lbl').textContent = lit ? 'Candle lit' : 'Light a candle';
    };
    setLit(store.get(key) === '1');
    candle.addEventListener('click', () => {
      const lit = candle.getAttribute('aria-pressed') !== 'true';
      setLit(lit); store.set(key, lit ? '1' : '0');
    });
  }

  // youtube: load the player only when tapped
  document.querySelectorAll('.yt button').forEach(b => b.addEventListener('click', () => {
    const box = b.parentElement;
    box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${box.dataset.id}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Video"></iframe>`;
  }));

  // family tree: start with the highlighted person in the middle
  document.querySelectorAll('.ft').forEach(ft => {
    const ego = ft.querySelector('.ego');
    if (!ego || ft.scrollWidth <= ft.clientWidth) return;
    const e = ego.getBoundingClientRect(), f = ft.getBoundingClientRect();
    ft.scrollLeft += e.left + e.width / 2 - (f.left + f.width / 2);
  });

  // lightbox
  const lb = $('#lightbox');
  const items = [...document.querySelectorAll('.gallery .ph')];
  if (!lb || !lb.showModal) return;
  const img = lb.querySelector('img'), cap = lb.querySelector('figcaption');
  let list = items, i = 0;
  function show(n) {
    i = (n + list.length) % list.length;
    const a = list[i];
    img.src = a.getAttribute('href');
    img.alt = a.dataset.caption || 'Photo';
    cap.textContent = a.dataset.caption || '';
    lb.querySelector('.lb-prev').hidden = lb.querySelector('.lb-next').hidden = list.length < 2;
  }
  function open(group, n, e) { e.preventDefault(); list = group; show(n); lb.showModal(); }
  items.forEach((a, n) => a.addEventListener('click', e => open(items, n, e)));
  document.querySelectorAll('.portrait.ph').forEach(a => a.addEventListener('click', e => open([a], 0, e)));
  lb.querySelector('.lb-close').addEventListener('click', () => lb.close());
  lb.querySelector('.lb-prev').addEventListener('click', () => show(i - 1));
  lb.querySelector('.lb-next').addEventListener('click', () => show(i + 1));
  lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
  lb.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') show(i - 1);
    if (e.key === 'ArrowRight') show(i + 1);
  });
  let x0 = null;
  lb.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50 && list.length > 1) show(i + (dx < 0 ? 1 : -1));
  });
})();
