# Just Super

A graphic novel reader. The shelf has one book. Open it to read the title pages, then Chapter One and Chapter Two, two pages at a time or one.

## Add a chapter

Page order and the cover path live in `src/book.js`.

1. Put the new page images in a folder under `public/`.
2. Append a chapter to `chapters` with a `label` and `pages` in reading order.
3. `cover` is the only cover image. Replace that path to change the art on the shelf.

## Site

GitHub Pages publishes `main` to `https://solarpaddles.github.io/just-super/`. The Pages build sets `VITE_BASE=/just-super/`. A build without that variable keeps site-root paths, which is what the current hosted app uses.

## Scripts

```bash
npm install
npm run dev
npm run build
npm test
```
