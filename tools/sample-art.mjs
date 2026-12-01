// Generates illustrated stand-ins for the sample pages (no real people or photos),
// plus a short slideshow video, into content/sample*/media/.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const out = (code, name) => { const d = path.join(ROOT, 'content', code, 'media'); fs.mkdirSync(d, { recursive: true }); return path.join(d, name); };
const W = 1600, H = 1100;

const palm = (x, base, h, lean = 0, color = '#1d2a22') => {
  const topX = x + lean, topY = base - h;
  const fronds = Array.from({ length: 9 }, (_, i) => {
    const a = (-170 + i * 22) * Math.PI / 180, len = 120 + (i % 3) * 30;
    const ex = topX + Math.cos(a) * len, ey = topY + Math.sin(a) * len * .55 + 40;
    const cx = topX + Math.cos(a) * len * .5, cy = topY + Math.sin(a) * len * .5 - 30;
    return `<path d="M${topX} ${topY} Q${cx} ${cy} ${ex} ${ey}" stroke="${color}" stroke-width="10" fill="none" stroke-linecap="round"/>`;
  }).join('');
  return `<path d="M${x} ${base} Q${x + lean * .2} ${base - h * .5} ${topX} ${topY}" stroke="${color}" stroke-width="16" fill="none" stroke-linecap="round"/>${fronds}`;
};
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const grain = `<filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .07 0"/></filter><rect width="100%" height="100%" filter="url(#g)"/>`;

const scenes = {
  backwaters: svg(W, H, `<defs><linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="#f6b26b"/><stop offset=".55" stop-color="#f7d9a0"/><stop offset="1" stop-color="#e8a86a"/></linearGradient>
    <linearGradient id="w" x2="0" y2="1"><stop offset="0" stop-color="#d99a63"/><stop offset="1" stop-color="#6b4a3a"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#s)"/><circle cx="1050" cy="560" r="90" fill="#fff1c9" opacity=".9"/>
    <rect y="640" width="${W}" height="${H - 640}" fill="url(#w)"/>
    <ellipse cx="1050" cy="700" rx="160" ry="10" fill="#fff1c9" opacity=".5"/><ellipse cx="1050" cy="760" rx="110" ry="7" fill="#fff1c9" opacity=".35"/>
    <path d="M0 640 Q400 610 800 640 T1600 630 V660 H0z" fill="#2a2a20"/>
    ${palm(180, 650, 420, -60)}${palm(330, 650, 360, 40)}${palm(1380, 645, 460, 70)}${palm(1500, 650, 340, -30)}
    <path d="M560 760 h300 l-30 34 h-240z" fill="#2a1d14"/><path d="M600 760 q110 -70 220 0" fill="#3b2a1d"/>${grain}`),

  paddy: svg(W, H, `<defs><linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="#bfe0f0"/><stop offset="1" stop-color="#eef6ea"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#s)"/>
    <path d="M0 470 Q300 380 620 450 T1250 410 T1600 440 V560 H0z" fill="#7fa58a" opacity=".7"/>
    ${Array.from({ length: 9 }, (_, i) => `<path d="M0 ${520 + i * 70} Q800 ${500 + i * 70 - 20} 1600 ${520 + i * 70} V${H} H0z" fill="${['#6fae3f', '#86c04f', '#5f9d35'][i % 3]}"/>`).join('')}
    ${Array.from({ length: 60 }, (_, i) => { const x = (i * 97) % W, y = 640 + ((i * 53) % 420); return `<path d="M${x} ${y} l-6 -26 M${x} ${y} l4 -30 M${x} ${y} l12 -22" stroke="#3f7a26" stroke-width="3"/>`; }).join('')}
    ${palm(1300, 520, 300, 40, '#3c5a3f')}${palm(1420, 520, 250, -20, '#3c5a3f')}${grain}`),

  church: svg(W, H, `<defs><linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="#9cc6e6"/><stop offset="1" stop-color="#f3eee2"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#s)"/>
    <path d="M0 820 Q500 700 900 760 T1600 740 V${H} H0z" fill="#7a9b6a"/>
    <g transform="translate(560 300)">
      <rect x="0" y="180" width="480" height="340" fill="#fbfaf5"/>
      <path d="M0 180 L240 40 L480 180z" fill="#f0ede4"/>
      <rect x="190" y="-90" width="100" height="170" fill="#fbfaf5"/><path d="M190 -90 L240 -150 L290 -90z" fill="#e9e4d8"/>
      <rect x="236" y="-200" width="8" height="60" fill="#b89a60"/><rect x="220" y="-182" width="40" height="8" fill="#b89a60"/>
      <path d="M200 520 V400 a40 40 0 0 1 80 0 V520z" fill="#6b4a3a"/>
      <path d="M60 330 V260 a30 30 0 0 1 60 0 V330z M360 330 V260 a30 30 0 0 1 60 0 V330z" fill="#8bb0c9"/>
      <circle cx="240" cy="270" r="34" fill="#8bb0c9"/>
    </g>
    ${palm(330, 830, 380, -40, '#35513a')}${palm(1300, 820, 420, 50, '#35513a')}${grain}`),

  lamp: svg(1100, 1400, `<defs><radialGradient id="glow" cx=".5" cy=".3" r=".5"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".55"/><stop offset="1" stop-color="#1a120b" stop-opacity="0"/></radialGradient>
    <linearGradient id="brass" x2="1"><stop offset="0" stop-color="#8a5a1c"/><stop offset=".45" stop-color="#f0c26a"/><stop offset="1" stop-color="#7a4d16"/></linearGradient></defs>
    <rect width="1100" height="1400" fill="#1a120b"/><rect width="1100" height="1400" fill="url(#glow)"/>
    <g fill="url(#brass)">
      <ellipse cx="550" cy="1180" rx="230" ry="46"/><rect x="530" y="560" width="40" height="620"/>
      <ellipse cx="550" cy="560" rx="200" ry="40"/><ellipse cx="550" cy="760" rx="90" ry="22"/><ellipse cx="550" cy="960" rx="120" ry="28"/>
      <path d="M520 470 q30 -90 60 0z"/>
    </g>
    ${[-150, -50, 50, 150].map(dx => `<path d="M${550 + dx} 520 q-16 -50 0 -100 q16 50 0 100z" fill="#ffd36b"/><path d="M${550 + dx} 512 q-7 -28 0 -56 q7 28 0 56z" fill="#fff6d8"/>`).join('')}
    ${grain}`),

  home: svg(W, H, `<defs><linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="#cfe3e8"/><stop offset="1" stop-color="#f4efe3"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#s)"/><rect y="800" width="${W}" height="300" fill="#9bb46f"/>
    <g transform="translate(420 380)">
      <path d="M-60 200 L380 0 L820 200z" fill="#a4442e"/><path d="M-60 200 L820 200 L780 230 L-20 230z" fill="#7d3222"/>
      <rect x="0" y="230" width="760" height="200" fill="#f1e6cf"/><rect x="0" y="420" width="760" height="20" fill="#c9b48f"/>
      ${[60, 200, 520, 660].map(x => `<rect x="${x}" y="230" width="16" height="190" fill="#7a5233"/>`).join('')}
      <rect x="320" y="290" width="120" height="140" fill="#6b4a3a"/><rect x="120" y="300" width="70" height="60" fill="#5b7f8f"/><rect x="570" y="300" width="70" height="60" fill="#5b7f8f"/>
    </g>
    ${palm(220, 820, 470, -30, '#2f4a32')}${palm(1420, 820, 430, 40, '#2f4a32')}
    <circle cx="300" cy="860" r="60" fill="#5f8a45"/><circle cx="1290" cy="870" r="70" fill="#5f8a45"/>${grain}`),

  hibiscus: svg(W, H, `<rect width="${W}" height="${H}" fill="#2f4a2c"/>
    ${Array.from({ length: 26 }, (_, i) => { const x = (i * 211) % W, y = (i * 137) % H, r = (i * 37) % 360; return `<ellipse cx="${x}" cy="${y}" rx="110" ry="46" transform="rotate(${r} ${x} ${y})" fill="${i % 2 ? '#3f6a37' : '#4f7d40'}"/>`; }).join('')}
    ${[[520, 520, 1], [1080, 430, .8], [880, 820, .7]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map(r => `<path d="M0 0 C-90 -60 -60 -230 0 -220 C60 -230 90 -60 0 0z" fill="#d7263d" transform="rotate(${r})"/>`).join('')}<circle r="34" fill="#8e1023"/><path d="M0 0 L60 -150" stroke="#f6d36b" stroke-width="8"/><circle cx="60" cy="-150" r="12" fill="#f6d36b"/></g>`).join('')}
    ${grain}`),

  candles: svg(W, H, `<rect width="${W}" height="${H}" fill="#140e0a"/>
    ${[[300, 300], [520, 380], [760, 260], [1000, 360], [1240, 300], [420, 180], [880, 160], [1130, 200]].map(([x, h], i) => `
      <radialGradient id="c${i}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".45"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>
      <circle cx="${x}" cy="${1000 - h - 40}" r="170" fill="url(#c${i})"/>
      <rect x="${x - 38}" y="${1000 - h}" width="76" height="${h}" rx="8" fill="#f4ead6"/><rect x="${x - 38}" y="${1000 - h}" width="22" height="${h}" fill="#e2d4b7"/>
      <path d="M${x} ${1000 - h - 8} q-18 -46 0 -86 q18 40 0 86z" fill="#ffc54f"/><path d="M${x} ${1000 - h - 12} q-8 -24 0 -48 q8 24 0 48z" fill="#fff4d0"/>`).join('')}
    <rect y="1000" width="${W}" height="100" fill="#2a1d14"/>${grain}`),

  wreath: svg(W, H, `<rect width="${W}" height="${H}" fill="#e9e4da"/>
    <circle cx="800" cy="550" r="330" fill="none" stroke="#5d7a52" stroke-width="90"/>
    ${Array.from({ length: 34 }, (_, i) => { const a = i / 34 * Math.PI * 2, x = 800 + Math.cos(a) * 330, y = 550 + Math.sin(a) * 330; return `<g transform="translate(${x} ${y}) rotate(${i * 23})">${[0, 72, 144, 216, 288].map(r => `<ellipse cx="0" cy="-20" rx="16" ry="26" fill="${i % 3 ? '#ffffff' : '#f6eccd'}" transform="rotate(${r})"/>`).join('')}<circle r="9" fill="#e8c35a"/></g>`; }).join('')}
    ${grain}`),

  portrait: svg(1000, 1000, `<defs><radialGradient id="bg" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#f3e3c8"/><stop offset="1" stop-color="#c99b6d"/></radialGradient></defs>
    <rect width="1000" height="1000" fill="url(#bg)"/>
    <path d="M150 1000 Q170 720 500 690 Q830 720 850 1000z" fill="#fbf7ee"/>
    <path d="M190 1000 Q215 760 420 715 L470 1000z" fill="#f4ead6"/>
    <path d="M760 760 Q840 820 850 1000 H800 Q790 850 720 780z" fill="#d8a845"/>
    <path d="M200 1000 Q215 800 330 735" stroke="#d8a845" stroke-width="22" fill="none"/>
    <rect x="445" y="560" width="110" height="150" rx="40" fill="#b98262"/>
    <ellipse cx="500" cy="430" rx="175" ry="205" fill="#c48c6b"/>
    <path d="M318 420 Q300 220 500 205 Q700 220 682 420 Q660 300 500 290 Q340 300 318 420z" fill="#d9d6d1"/>
    <circle cx="500" cy="215" r="70" fill="#cfcbc4"/>
    <path d="M420 440 q25 14 50 0 M530 440 q25 14 50 0" stroke="#5a3a2c" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M455 540 q45 30 90 0" stroke="#7a4636" stroke-width="7" fill="none" stroke-linecap="round"/>
    <circle cx="500" cy="372" r="9" fill="#9b2a2a" opacity=".0"/>
    <path d="M500 450 q-8 40 6 56" stroke="#9e6a50" stroke-width="5" fill="none" stroke-linecap="round"/>
    <circle cx="330" cy="470" r="10" fill="#e8c35a"/><circle cx="670" cy="470" r="10" fill="#e8c35a"/>
    <path d="M420 712 Q500 770 580 712" stroke="#e8c35a" stroke-width="5" fill="none"/><path d="M500 742 l-10 22 h20z" fill="#e8c35a"/>
    ${grain}`),
};

const plan = {
  sample: ['portrait', 'backwaters', 'paddy', 'church', 'lamp', 'home', 'hibiscus'],
  'sample-funeral': ['wreath'],
  'sample-40': ['lamp'],
  'sample-anniversary': ['candles', 'church'],
};
for (const [code, names] of Object.entries(plan)) {
  for (const n of names) {
    await sharp(Buffer.from(scenes[n])).jpeg({ quality: 92 }).toFile(out(code, `${n}.jpg`));
  }
}

// short slideshow for the anniversary page
const v = out('sample-anniversary', 'slideshow.mp4');
const imgs = ['candles', 'church', 'backwaters', 'lamp'].map(n => path.join(ROOT, 'content', n === 'candles' || n === 'church' ? 'sample-anniversary' : 'sample', 'media', `${n}.jpg`));
const args = ['-y', '-loglevel', 'error'];
imgs.forEach(f => args.push('-loop', '1', '-t', '4', '-i', f));
const fc = imgs.map((_, i) => `[${i}:v]scale=1600:-2,crop=1600:900,zoompan=z='min(zoom+0.0009,1.1)':d=100:s=1280x720:fps=25,fade=t=in:st=0:d=0.6,fade=t=out:st=3.4:d=0.6,trim=duration=4[v${i}]`).join(';')
  + ';' + imgs.map((_, i) => `[v${i}]`).join('') + `concat=n=${imgs.length}:v=1:a=0,format=yuv420p[out]`;
args.push('-filter_complex', fc, '-map', '[out]', '-c:v', 'libx264', '-crf', '24', '-movflags', '+faststart', v);
execFileSync('ffmpeg', args);
console.log('sample art + slideshow written');
