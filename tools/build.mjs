// Builds every page in content/<code>/page.json into a static folder <code>/ at the repo root,
// plus its QR (qr.svg, qr.png), a print card (print.html) and the home page (index.html).
//
//   npm run build            build everything
//   npm run build -- k7m2q   build only these codes (home page is always rebuilt)
//
// Media originals live in content/<code>/media/ (git-ignored). When that folder is missing
// (e.g. a fresh clone), the already-processed files in <code>/img and <code>/video are kept.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import QRCode from 'qrcode';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8'));
const CONTENT = path.join(ROOT, 'content');
const ASSET_V = Date.now().toString(36);

const only = process.argv.slice(2);
const codes = fs.readdirSync(CONTENT).filter(c => fs.existsSync(path.join(CONTENT, c, 'page.json')));
const pages = Object.fromEntries(codes.map(c => [c, { code: c, ...JSON.parse(fs.readFileSync(path.join(CONTENT, c, 'page.json'), 'utf8')) }]));

// ---------- helpers ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!m) return String(y);
  if (!d) return `${MONTHS[m - 1]} ${y}`;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
function ageAt(born, died) {
  const [by, bm = 1, bd = 1] = String(born).split('-').map(Number);
  const [dy, dm = 1, dd = 1] = String(died).split('-').map(Number);
  let a = dy - by;
  if (dm < bm || (dm === bm && dd < bd)) a--;
  return a;
}
function fmtTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const ap = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ap}`;
}
const paras = arr => (Array.isArray(arr) ? arr : arr ? [arr] : []).map(p => `<p>${esc(p)}</p>`).join('\n');
const pageUrl = code => `${site.baseUrl}${code}/`;
const titleOf = p => p.type === 'memorial' ? p.name : p.title;
const ytId = v => (String(v).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/) || [null, v])[1];

function ensureDir(d) { fs.mkdirSync(d, { recursive: true }); }
function sameOrNewer(src, out) { return fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(src).mtimeMs; }

// ---------- media ----------
async function processImage(code, file, { square = false } = {}) {
  const src = path.join(CONTENT, code, 'media', file);
  const outDir = path.join(ROOT, code, 'img');
  const base = path.parse(file).name.replace(/[^\w-]+/g, '-').toLowerCase();
  const full = path.join(outDir, `${base}.jpg`), thumb = path.join(outDir, `${base}-t.jpg`);
  if (fs.existsSync(src)) {
    ensureDir(outDir);
    if (!sameOrNewer(src, full)) {
      const img = sharp(src).rotate();
      if (square) await img.resize(900, 900, { fit: 'cover', position: 'attention' }).jpeg({ quality: 84, mozjpeg: true }).toFile(full);
      else await img.resize(1800, 1800, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(full);
      await sharp(full).resize(square ? 320 : 720, square ? 320 : 720, { fit: square ? 'cover' : 'inside', withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toFile(thumb);
    }
  } else if (!fs.existsSync(full)) {
    throw new Error(`${code}: missing ${file} (no original in content/${code}/media and no processed copy)`);
  }
  const m = await sharp(full).metadata(), t = await sharp(thumb).metadata();
  return { full: `img/${base}.jpg`, thumb: `img/${base}-t.jpg`, w: m.width, h: m.height, tw: t.width, th: t.height };
}

function processVideo(code, v) {
  if (v.youtube) return { youtube: ytId(v.youtube), title: v.title };
  const src = path.join(CONTENT, code, 'media', v.file);
  const outDir = path.join(ROOT, code, 'video');
  const base = path.parse(v.file).name.replace(/[^\w-]+/g, '-').toLowerCase();
  const out = path.join(outDir, `${base}.mp4`), poster = path.join(outDir, `${base}.jpg`);
  if (fs.existsSync(src)) {
    ensureDir(outDir);
    if (!sameOrNewer(src, out)) {
      console.log(`  encoding ${v.file} …`);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', "scale='min(1280,iw)':-2", '-c:v', 'libx264', '-preset', 'slow',
        '-crf', '27', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', out]);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(v.posterAt ?? 1), '-i', out, '-frames:v', '1', '-vf', 'scale=960:-2', '-q:v', '4', poster]);
    }
  } else if (!fs.existsSync(out)) {
    throw new Error(`${code}: missing video ${v.file}`);
  }
  const mb = fs.statSync(out).size / 1048576;
  if (mb > 90) throw new Error(`${code}: ${v.file} is ${mb.toFixed(0)} MB after encoding; GitHub's limit is 100 MB. Trim it or use YouTube.`);
  if (mb > 40) console.warn(`  ! ${v.file} is ${mb.toFixed(0)} MB; consider trimming or YouTube`);
  return { file: `video/${base}.mp4`, poster: `video/${base}.jpg`, title: v.title };
}

// ---------- shared html ----------
function head({ title, description, image, url, noindex, rel = '../' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
${noindex ? '<meta name="robots" content="noindex" />\n' : ''}<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
${image ? `<meta property="og:image" content="${esc(image)}" />\n` : ''}<meta property="og:url" content="${esc(url)}" />
<link rel="canonical" href="${esc(url)}" />
<link rel="icon" href="${rel}assets/icon.svg" type="image/svg+xml" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,400&family=Inter:wght@400;500;600&family=Noto+Sans+Malayalam:wght@400;600&display=swap" rel="stylesheet" />
<link rel="stylesheet" href="${rel}assets/site.css?v=${ASSET_V}" />
<script>try{var t=localStorage.getItem('mem-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
</head>`;
}
const themeBtn = `<button class="icon-btn" id="theme" type="button" aria-label="Switch light or dark"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36A5.5 5.5 0 0 1 13.36 3.1 9 9 0 0 0 12 3z"/></svg></button>`;
const shareBtn = `<button class="btn ghost" id="share" type="button"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1z"/></svg>Share</button>`;
function topbar(rel = '../') {
  return `<header class="topbar"><div class="wrap"><a class="brand" href="${rel}"><img src="${rel}assets/icon.svg" alt="" width="22" height="22" />${esc(site.siteName)}</a>${themeBtn}</div></header>`;
}
function foot(extra = '', rel = '../') {
  return `<footer class="foot"><div class="wrap">${extra}<p class="made"><a href="${rel}">${esc(site.siteName)}</a> · ${esc(site.tagline)}</p></div></footer>
<dialog id="lightbox" aria-label="Photo viewer">
  <button class="lb-close icon-btn" type="button" aria-label="Close">✕</button>
  <button class="lb-prev icon-btn" type="button" aria-label="Previous photo">‹</button>
  <figure><img alt="" /><figcaption></figcaption></figure>
  <button class="lb-next icon-btn" type="button" aria-label="Next photo">›</button>
</dialog>
<script src="${rel}assets/site.js?v=${ASSET_V}" defer></script>
</body>
</html>
`;
}

function gallery(photos) {
  if (!photos.length) return '';
  return `<section class="section" id="photos"><div class="wrap">
  <h2 class="sec-title">Photos</h2>
  <div class="gallery">
${photos.map((p, i) => `    <a class="ph" href="${p.full}" data-i="${i}" data-caption="${esc(p.caption)}"><img src="${p.thumb}" width="${p.tw}" height="${p.th}" alt="${esc(p.caption || 'Photo')}" loading="lazy" />${p.caption ? `<span>${esc(p.caption)}</span>` : ''}</a>`).join('\n')}
  </div>
</div></section>`;
}
function videos(vs) {
  if (!vs.length) return '';
  return `<section class="section" id="videos"><div class="wrap">
  <h2 class="sec-title">Videos</h2>
  <div class="videos">
${vs.map(v => v.youtube
    ? `    <figure class="vid"><div class="yt" data-id="${esc(v.youtube)}"><img src="https://i.ytimg.com/vi/${esc(v.youtube)}/hqdefault.jpg" alt="" loading="lazy" /><button type="button" aria-label="Play ${esc(v.title || 'video')}">▶</button></div>${v.title ? `<figcaption>${esc(v.title)}</figcaption>` : ''}</figure>`
    : `    <figure class="vid"><video controls preload="none" playsinline poster="${v.poster}"><source src="${v.file}" type="video/mp4" /></video>${v.title ? `<figcaption>${esc(v.title)}</figcaption>` : ''}</figure>`).join('\n')}
  </div>
</div></section>`;
}
function sectionNav(items) {
  const present = items.filter(Boolean);
  if (present.length < 2) return '';
  return `<nav class="secnav" aria-label="On this page"><div class="wrap">${present.map(([id, label]) => `<a href="#${id}">${label}</a>`).join('')}</div></nav>`;
}
function sampleBanner(p) {
  return p.sample ? `<div class="sample-note">Sample page · the person and events are fictional · illustrations, not real photos</div>` : '';
}

// ---------- memorial ----------
function renderMemorial(p, m) {
  const events = Object.values(pages).filter(e => e.type === 'event' && e.memorial === p.code)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const dates = `${fmtDate(p.born)} – ${fmtDate(p.died)}`;
  const age = p.born && p.died && String(p.born).length >= 4 ? ageAt(p.born, p.died) : null;
  const desc = p.epitaph || `In loving memory of ${p.name}, ${dates}.`;
  return `${head({ title: `${p.name} · In loving memory`, description: desc, image: m.portrait ? pageUrl(p.code) + m.portrait.full : null, url: pageUrl(p.code), noindex: !p.listed })}
<body class="memorial">
${sampleBanner(p)}
${topbar()}
<section class="hero"><div class="wrap">
  ${m.portrait ? `<a class="portrait ph" href="${m.portrait.full}" data-caption="${esc(p.name)}"><img src="${m.portrait.full}" width="${m.portrait.w}" height="${m.portrait.h}" alt="Portrait of ${esc(p.name)}" /></a>` : `<div class="portrait empty" aria-hidden="true">${esc((p.name || '?').trim()[0])}</div>`}
  <p class="eyebrow">In loving memory</p>
  <h1>${esc(p.name)}</h1>
  ${p.nickname ? `<p class="nick">“${esc(p.nickname)}”</p>` : ''}
  <p class="dates">${esc(dates)}${age != null ? ` <span>· ${age} years</span>` : ''}</p>
  ${p.place ? `<p class="place">${esc(p.place)}</p>` : ''}
  ${p.epitaph ? `<blockquote class="epitaph">${esc(p.epitaph)}</blockquote>` : ''}
  <div class="hero-actions">${shareBtn}<button class="btn ghost candle-btn" id="candle" type="button" aria-pressed="false"><span class="flame" aria-hidden="true"></span><span class="lbl">Light a candle</span></button></div>
</div></section>
${sectionNav([p.story && ['story', 'Life'], p.timeline?.length && ['moments', 'Moments'], m.photos.length && ['photos', 'Photos'], m.videos.length && ['videos', 'Videos'], events.length && ['events', 'Events'], p.family?.length && ['family', 'Family']])}
<main>
${p.story ? `<section class="section" id="story"><div class="wrap prose">
  <h2 class="sec-title">Life</h2>
${paras(p.story)}
</div></section>` : ''}
${p.timeline?.length ? `<section class="section" id="moments"><div class="wrap">
  <h2 class="sec-title">Moments</h2>
  <ol class="timeline">
${p.timeline.map(t => `    <li><b>${esc(t.year)}</b><span>${esc(t.text)}</span></li>`).join('\n')}
  </ol>
</div></section>` : ''}
${gallery(m.photos)}
${videos(m.videos)}
${events.length ? `<section class="section" id="events"><div class="wrap">
  <h2 class="sec-title">Events</h2>
  <div class="cards">
${events.map(e => `    <a class="card" href="../${e.code}/"><span class="kind">${esc(e.kind || 'Event')}</span><b>${esc(e.title)}</b><span class="when">${esc(fmtDate(e.date))}${e.venue?.name ? ` · ${esc(e.venue.name)}` : ''}</span></a>`).join('\n')}
  </div>
</div></section>` : ''}
${p.family?.length ? `<section class="section" id="family"><div class="wrap">
  <h2 class="sec-title">Family</h2>
  <dl class="family">
${p.family.map(f => `    <div><dt>${esc(f.relation)}</dt><dd>${esc(f.name)}${f.note ? ` <span>${esc(f.note)}</span>` : ''}</dd></div>`).join('\n')}
  </dl>
</div></section>` : ''}
</main>
${foot(p.rememberedBy ? `<p class="remembered">Remembered with love by ${esc(p.rememberedBy)}</p>` : '')}`;
}

// ---------- event ----------
function icsFor(p) {
  const [y, mo, d] = p.date.split('-');
  const dt = p.time ? `${y}${mo}${d}T${p.time.replace(':', '')}00` : `${y}${mo}${d}`;
  let end;
  if (p.time) {
    const [h, mi] = p.time.split(':').map(Number), mins = h * 60 + mi + (p.durationMinutes || 120);
    end = `${y}${mo}${d}T${String(Math.floor(mins / 60) % 24).padStart(2, '0')}${String(mins % 60).padStart(2, '0')}00`;
  } else {
    const nd = new Date(Date.UTC(+y, +mo - 1, +d + 1));
    end = nd.toISOString().slice(0, 10).replace(/-/g, '');
  }
  const val = p.time ? '' : ';VALUE=DATE';
  const fold = s => String(s || '').replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//memorials//EN', 'BEGIN:VEVENT', `UID:${p.code}@memorials`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    p.time ? `DTSTART;TZID=Asia/Kolkata:${dt}` : `DTSTART${val}:${dt}`, p.time ? `DTEND;TZID=Asia/Kolkata:${end}` : `DTEND${val}:${end}`,
    `SUMMARY:${fold(p.title)}`, p.venue?.name ? `LOCATION:${fold([p.venue.name, p.venue.address].filter(Boolean).join(', '))}` : '',
    `URL:${pageUrl(p.code)}`, 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
}
function renderEvent(p, m) {
  const mem = p.memorial && pages[p.memorial];
  const memPortrait = mem && fs.existsSync(path.join(ROOT, mem.code, 'img', 'portrait-t.jpg')) ? `../${mem.code}/img/portrait-t.jpg` : null;
  const when = [fmtDate(p.date), fmtTime(p.time)].filter(Boolean).join(' · ');
  const desc = `${p.kind ? p.kind + ': ' : ''}${p.title}, ${when}${p.venue?.name ? ', ' + p.venue.name : ''}.`;
  const upcoming = p.date >= new Date().toISOString().slice(0, 10);
  const cover = m.cover || m.photos[0];
  return `${head({ title: `${p.title}${mem ? ' · ' + mem.name : ''}`, description: desc, image: cover ? pageUrl(p.code) + cover.full : null, url: pageUrl(p.code), noindex: !p.listed })}
<body class="event">
${sampleBanner(p)}
${topbar()}
<section class="hero ev-hero${m.cover ? ' has-cover' : ''}"${m.cover ? ` style="--cover:url('${m.cover.full}')"` : ''}><div class="wrap">
  ${p.kind ? `<p class="eyebrow">${esc(p.kind)}</p>` : ''}
  <h1>${esc(p.title)}</h1>
  ${mem ? `<a class="inmem" href="../${mem.code}/">${memPortrait ? `<img src="${memPortrait}" alt="" width="44" height="44" />` : ''}<span>In memory of<b>${esc(mem.name)}</b><small>${esc(fmtDate(mem.born))} – ${esc(fmtDate(mem.died))}</small></span><i aria-hidden="true">→</i></a>` : ''}
  <div class="facts">
    <div><small>When</small><b>${esc(when)}</b></div>
    ${p.venue?.name ? `<div><small>Where</small><b>${esc(p.venue.name)}</b>${p.venue.address ? `<span>${esc(p.venue.address)}</span>` : ''}</div>` : ''}
  </div>
  <div class="hero-actions">
    ${p.venue?.mapUrl ? `<a class="btn primary" href="${esc(p.venue.mapUrl)}" target="_blank" rel="noopener">Directions ↗</a>` : ''}
    ${p.livestream ? `<a class="btn ${p.venue?.mapUrl ? 'ghost' : 'primary'}" href="${esc(p.livestream)}" target="_blank" rel="noopener">${upcoming ? 'Watch live' : 'Watch recording'} ↗</a>` : ''}
    ${upcoming ? `<a class="btn ghost" href="event.ics" download>Add to calendar</a>` : ''}
    ${shareBtn}
  </div>
</div></section>
${sectionNav([p.description && ['about', 'About'], p.programme?.length && ['programme', 'Programme'], m.photos.length && ['photos', 'Photos'], m.videos.length && ['videos', 'Videos']])}
<main>
${p.description ? `<section class="section" id="about"><div class="wrap prose">
${paras(p.description)}
</div></section>` : ''}
${p.programme?.length ? `<section class="section" id="programme"><div class="wrap">
  <h2 class="sec-title">Programme</h2>
  <ol class="timeline prog">
${p.programme.map(t => `    <li><b>${esc(fmtTime(t.time) || t.time || '')}</b><span>${esc(t.text)}</span></li>`).join('\n')}
  </ol>
</div></section>` : ''}
${gallery(m.photos)}
${videos(m.videos)}
</main>
${foot(p.hostedBy ? `<p class="remembered">${esc(p.hostedBy)}</p>` : '')}`;
}

// ---------- QR + print card ----------
async function writeQr(p) {
  const url = pageUrl(p.code), dir = path.join(ROOT, p.code);
  const opts = { errorCorrectionLevel: 'H', margin: 4, color: { dark: '#000000', light: '#ffffff' } };
  fs.writeFileSync(path.join(dir, 'qr.svg'), await QRCode.toString(url, { ...opts, type: 'svg' }));
  await QRCode.toFile(path.join(dir, 'qr.png'), url, { ...opts, width: 1600 });
  const sub = p.type === 'memorial' ? `${fmtDate(p.born)} – ${fmtDate(p.died)}` : [p.kind, fmtDate(p.date)].filter(Boolean).join(' · ');
  fs.writeFileSync(path.join(dir, 'print.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="robots" content="noindex" />
<title>QR · ${esc(titleOf(p))}</title>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;500&display=swap" rel="stylesheet" />
<style>
  @page { size: A4; margin: 16mm; }
  body { font-family: Inter, system-ui, sans-serif; color: #111; background: #fff; margin: 0; }
  .sheet { display: grid; gap: 14mm; justify-items: center; padding-top: 6mm; }
  .card { width: 90mm; border: .3mm solid #bbb; border-radius: 4mm; padding: 7mm; text-align: center; }
  .card.big { width: 120mm; }
  .card img { width: 100%; display: block; image-rendering: pixelated; }
  h1 { font: 600 6mm/1.2 Fraunces, Georgia, serif; margin: 4mm 0 1mm; }
  p { margin: 0; font-size: 3.4mm; color: #444; }
  .scan { margin-top: 3mm; font-size: 3mm; letter-spacing: .12em; text-transform: uppercase; color: #666; }
  .url { margin-top: 1.5mm; font-size: 2.8mm; color: #888; word-break: break-all; }
  .note { max-width: 150mm; font-size: 3mm; color: #555; line-height: 1.5; }
  @media screen { body { background: #eee; } .sheet { padding: 24px 16px; } .card { background: #fff; } }
</style></head><body><div class="sheet">
  <div class="card big"><img src="qr.svg" alt="QR code" /><h1>${esc(titleOf(p))}</h1><p>${esc(sub)}</p><p class="scan">Scan to see memories</p><p class="url">${esc(url)}</p></div>
  <div class="card"><img src="qr.svg" alt="QR code" /><p class="scan">Scan to see memories</p></div>
  <p class="note">For engraving use <b>qr.svg</b> (vector, any size). Keep the QR at least 30 mm wide on stone or metal, with a plain border of 4 squares around it, as included.
  Laser-etched stainless steel or a ceramic photo plate lasts far longer than engraving straight into granite. Test-scan the plate before fixing it.</p>
</div></body></html>
`);
}

// ---------- home page ----------
function renderHome(cards) {
  const memorials = cards.filter(c => c.p.type === 'memorial');
  return `${head({ title: `${site.siteName} · ${site.tagline}`, description: 'A QR on the headstone that opens a page of photos, videos and the story of a life. Each remembrance event gets its own QR too.', image: null, url: site.baseUrl, rel: '' })}
<body class="home">
${topbar('')}
<section class="hero home-hero"><div class="wrap">
  <p class="eyebrow">QR memorials</p>
  <h1>${esc(site.tagline)}</h1>
  <p class="lede">A small QR on the headstone opens a page with their photos, videos and life story. Funerals, the 40th day and anniversaries each get a QR of their own, all linked back to the person they remember.</p>
  <div class="hero-actions">${memorials[0] ? `<a class="btn primary" href="${memorials[0].p.code}/">See a sample memorial</a>` : ''}<a class="btn ghost" href="${esc(site.contact.url)}">${esc(site.contact.label)}</a></div>
</div></section>
<main>
<section class="section"><div class="wrap">
  <h2 class="sec-title">How it works</h2>
  <ol class="steps">
    <li><b>Share the memories</b><span>Photos, short videos, a few lines about their life, and the people they leave behind.</span></li>
    <li><b>We build the page</b><span>A calm, fast page that opens on any phone, with no app and no login. The family checks it before it goes on stone.</span></li>
    <li><b>Engrave the QR</b><span>A print-ready QR for the headstone plate, plus separate QRs for the funeral card, the 40th day and every anniversary.</span></li>
  </ol>
</div></section>
${cards.length ? `<section class="section"><div class="wrap">
  <h2 class="sec-title">Pages</h2>
  <div class="cards">
${cards.map(({ p, thumb }) => `    <a class="card${thumb ? ' with-img' : ''}" href="${p.code}/">${thumb ? `<img src="${p.code}/${thumb}" alt="" loading="lazy" />` : ''}<span class="kind">${p.type === 'memorial' ? 'Memorial' : esc(p.kind || 'Event')}${p.sample ? ' · sample' : ''}</span><b>${esc(titleOf(p))}</b><span class="when">${esc(p.type === 'memorial' ? `${fmtDate(p.born).slice(-4)} – ${fmtDate(p.died).slice(-4)}` : fmtDate(p.date))}</span></a>`).join('\n')}
  </div>
</div></section>` : ''}
<section class="section"><div class="wrap">
  <h2 class="sec-title">Built to last</h2>
  <ul class="lasting">
    <li><b>No server to switch off</b><span>Every page is a plain, ready-made web page with nothing running behind it. There is no database or login that could break.</span></li>
    <li><b>Damage-tolerant QR</b><span>Codes use the highest error correction, so they still scan with up to 30% of the pattern worn or chipped.</span></li>
    <li><b>Kept in several places</b><span>Pages and photos live in version history with offline backups, and the family receives a full copy.</span></li>
    <li><b>Private by default</b><span>Pages are hidden from search engines and open only from the QR or a shared link, unless the family asks otherwise.</span></li>
  </ul>
</div></section>
</main>
${foot('', '')}`;
}

// ---------- run ----------
const homeCards = [];
for (const code of codes) {
  const p = pages[code];
  if (!['memorial', 'event'].includes(p.type)) throw new Error(`${code}: type must be "memorial" or "event"`);
  if (p.type === 'event' && p.memorial && !pages[p.memorial]) throw new Error(`${code}: memorial "${p.memorial}" not found`);
  const build = !only.length || only.includes(code);
  const outDir = path.join(ROOT, code);
  if (build) {
    console.log(`${code}  ${p.type}  ${titleOf(p)}`);
    ensureDir(outDir);
    const m = { portrait: null, cover: null, photos: [], videos: [] };
    if (p.portrait) m.portrait = { ...(await processImage(code, p.portrait, { square: true })) };
    if (p.portrait && path.parse(m.portrait.full).name !== 'portrait') {
      // keep a predictable name so event pages can show the memorial's portrait
      fs.copyFileSync(path.join(outDir, m.portrait.full), path.join(outDir, 'img', 'portrait.jpg'));
      fs.copyFileSync(path.join(outDir, m.portrait.thumb), path.join(outDir, 'img', 'portrait-t.jpg'));
    }
    if (p.cover) m.cover = await processImage(code, p.cover);
    for (const ph of p.photos || []) m.photos.push({ ...(await processImage(code, ph.file)), caption: ph.caption });
    for (const v of p.videos || []) m.videos.push(processVideo(code, v));
    fs.writeFileSync(path.join(outDir, 'index.html'), p.type === 'memorial' ? renderMemorial(p, m) : renderEvent(p, m));
    if (p.type === 'event' && p.date) fs.writeFileSync(path.join(outDir, 'event.ics'), icsFor(p));
    await writeQr(p);
  }
  if (p.listed || p.sample) {
    const t = p.type === 'memorial' ? 'img/portrait-t.jpg' : (p.cover || p.photos?.[0]?.file) ? `img/${path.parse(p.cover || p.photos[0].file).name.replace(/[^\w-]+/g, '-').toLowerCase()}-t.jpg` : null;
    homeCards.push({ p, thumb: t && fs.existsSync(path.join(outDir, t)) ? t : null });
  }
}
// memorials first, each followed by its events in date order
homeCards.sort((a, b) => {
  const key = c => [c.p.type === 'memorial' ? c.p.code : (c.p.memorial || c.p.code), c.p.type === 'memorial' ? '0' : '1' + (c.p.date || '')].join('|');
  return key(a).localeCompare(key(b));
});
fs.writeFileSync(path.join(ROOT, 'index.html'), renderHome(homeCards));
console.log(`built ${only.length ? only.join(', ') : codes.length + ' page(s)'} + home`);
