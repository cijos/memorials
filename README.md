# Memorials

QR memorial pages: https://cijos.github.io/memorials/

Every QR opens one page. There are two kinds:

- **memorial**: a person: portrait, life story, moments, photos, videos, family. It lists all of that person's events.
- **event**: funeral, 40th day, anniversaries (or anything else): date, venue + directions, programme, livestream,
  photos, videos, add-to-calendar while it's upcoming. Set `"memorial": "<code>"` to link it to a person.

The whole site is static (GitHub Pages). There is no server or database that can go down.

## Add a page

```sh
npm install                                    # once
npm run new -- memorial "Full Name"            # prints the new code, e.g. k7m2qa
npm run new -- event "First death anniversary" --memorial k7m2qa
# put photos / videos in content/<code>/media/, fill in content/<code>/page.json
npm run build -- <code>                        # or just: npm run build
git add -A && git commit -m "Add <name>" && git push
```

Each built page folder `<code>/` contains:

| file | what |
|---|---|
| `index.html` | the page the QR opens |
| `qr.svg` | vector QR for engraving (error correction H, 4-module quiet zone) |
| `qr.png` | 1600 px QR for printing |
| `print.html` | print card with the name and dates |
| `event.ics` | calendar file (events only) |

Photos are resized to 1800 px (plus thumbnails) and videos re-encoded to 720p H.264 by `ffmpeg`. A video over 90 MB
after encoding is refused (GitHub's limit is 100 MB per file). Use `{"youtube": "<link>"}` for long videos.

**Originals** in `content/*/media/` are git-ignored to keep the repo small. Keep them elsewhere: back them up to the
Pi and give the family a copy.

## Rules for QR codes that last

- A code never changes or gets reused once printed. Codes are random, 6 characters, with no 0/o/1/l/i.
- Pages are `noindex` unless `"listed": true`.
- Adding a custom domain later (e.g. `m.cijo.one`) makes GitHub redirect the old `github.io` links to it. Old QRs keep
  working **only as long as that domain is renewed**, so only do it if the domain will be kept for good.
- Engrave `qr.svg` at least 30 mm wide on laser-etched steel or a ceramic plate. Test-scan before fixing it.

`npm run sample-art` regenerates the illustrated stand-ins used by the fictional `sample*` pages.
