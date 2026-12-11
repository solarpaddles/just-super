# Just Super

A graphic novel reader. The shelf has one book. Open it to read Chapter One, two pages at a time or one.

## Add a chapter

Page order and the cover path live in `src/book.js`.

1. Put the new page images in a folder under `public/`.
2. Append a chapter to `chapters` with a `label` and `pages` in reading order.
3. Replace `cover` when the real cover art is ready. That field is the only cover image.

## Scripts

```bash
npm install
npm run dev
npm run build
npm test
```
