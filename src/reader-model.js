export const STORAGE_KEY = "just-super-page-mode";
export const NARROW_QUERY = "(max-width: 820px)";

export function flattenChapters(book) {
  const pages = [];
  for (const chapter of book.chapters) {
    chapter.pages.forEach((src, indexInChapter) => {
      pages.push({
        src,
        chapterId: chapter.id,
        chapterLabel: chapter.label,
        indexInChapter,
        chapterPageCount: chapter.pages.length,
        number: pages.length + 1,
      });
    });
  }
  return pages;
}

export function positionCount(pageCount, mode) {
  if (pageCount <= 0) return 0;
  return mode === "spread" ? Math.ceil(pageCount / 2) : pageCount;
}

export function clampPosition(position, count) {
  if (count <= 0) return 0;
  return Math.max(0, Math.min(position, count - 1));
}

/** Move one step. Stays put at either end — positions do not wrap. */
export function stepPosition(position, delta, count) {
  if (count <= 0) return 0;
  const next = position + delta;
  if (next < 0 || next > count - 1) return position;
  return next;
}

export function pagesAt(pages, mode, position) {
  if (position < 0) return [];
  if (mode === "single") {
    const page = pages[position];
    return page ? [page] : [];
  }
  const start = position * 2;
  return [pages[start], pages[start + 1]].filter(Boolean);
}

export function modeFromStorage(saved, isNarrow) {
  if (saved === "single" || saved === "spread") return saved;
  return isNarrow ? "single" : "spread";
}

/** Keep the leftmost visible page on screen when the view changes. */
export function positionForMode(currentMode, nextMode, position) {
  if (currentMode === nextMode) return position;
  if (currentMode === "spread" && nextMode === "single") return position * 2;
  if (currentMode === "single" && nextMode === "spread") {
    return Math.floor(position / 2);
  }
  return position;
}

export function pageStatus(visible, total) {
  if (!visible.length || total <= 0) return "";
  const first = visible[0].number;
  const last = visible[visible.length - 1].number;
  if (first === last) return `Page ${first} of ${total}`;
  return `Pages ${first}–${last} of ${total}`;
}

export function chapterHeading(visible) {
  const labels = [];
  for (const page of visible) {
    if (!labels.includes(page.chapterLabel)) labels.push(page.chapterLabel);
  }
  return labels.join(" · ");
}
