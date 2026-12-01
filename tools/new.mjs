// Create a new page with a fresh, hard-to-guess short code.
//   npm run new -- memorial "Full Name"
//   npm run new -- event "First death anniversary" --memorial k7m2q
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const [type, title, ...rest] = process.argv.slice(2);
const memIdx = rest.indexOf('--memorial');
const memorial = memIdx >= 0 ? rest[memIdx + 1] : undefined;
if (!['memorial', 'event'].includes(type) || !title) {
  console.log('usage:\n  npm run new -- memorial "Full Name"\n  npm run new -- event "Title" [--memorial <code>]');
  process.exit(1);
}
if (memorial && !fs.existsSync(path.join(ROOT, 'content', memorial, 'page.json'))) {
  console.error(`memorial "${memorial}" not found in content/`); process.exit(1);
}

// no 0/o, 1/l/i: easy to read aloud or type from a printed card
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
let code;
do {
  code = Array.from(crypto.randomBytes(6), b => ALPHA[b % ALPHA.length]).join('');
} while (fs.existsSync(path.join(ROOT, 'content', code)) || fs.existsSync(path.join(ROOT, code)));

const page = type === 'memorial' ? {
  type, name: title, nickname: '', born: 'YYYY-MM-DD', died: 'YYYY-MM-DD', place: '',
  epitaph: '', portrait: 'portrait.jpg',
  story: ['First paragraph about their life.'],
  timeline: [{ year: 'YYYY', text: 'Something that happened' }],
  photos: [{ file: 'photo1.jpg', caption: '' }],
  videos: [],
  family: [{ relation: 'Wife', name: '' }],
  rememberedBy: 'their family', listed: false,
} : {
  type, kind: title, title, memorial, date: 'YYYY-MM-DD', time: 'HH:MM', durationMinutes: 120,
  venue: { name: '', address: '', mapUrl: '' }, livestream: '',
  description: [''], programme: [{ time: 'HH:MM', text: '' }],
  cover: '', photos: [], videos: [], hostedBy: '', listed: false,
};
const dir = path.join(ROOT, 'content', code);
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
fs.writeFileSync(path.join(dir, 'page.json'), JSON.stringify(page, null, 2) + '\n');
console.log(`created content/${code}/page.json
1. put photos/videos in content/${code}/media/ and list them in page.json
   (videos: {"file": "clip.mp4", "title": ""} or {"youtube": "<link>", "title": ""})
2. npm run build -- ${code}
3. check ${code}/index.html, then print ${code}/print.html / engrave ${code}/qr.svg
QR will open: https://cijos.github.io/memorials/${code}/`);
