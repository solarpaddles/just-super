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

/** Front cover shown alone at reader position 0. Interior pages start at 1. */
export function coverPage(book) {
  if (!book?.cover) return null;
  return {
    src: book.cover,
    chapterId: "cover",
    chapterLabel: "Cover",
    indexInChapter: 0,
    chapterPageCount: 1,
    number: 0,
    isCover: true,
  };
}

export function readerPositionCount(interiorCount, mode) {
  return 1 + positionCount(interiorCount, mode);
}

export function pagesAtReader(pages, cover, mode, position) {
  if (position < 0) return [];
  if (position === 0) return cover ? [cover] : [];
  return pagesAt(pages, mode, position - 1);
}

export function positionForModeReader(currentMode, nextMode, position) {
  if (position <= 0) return 0;
  return 1 + positionForMode(currentMode, nextMode, position - 1);
}

/** Reader position for a cover or interior page in the current view mode. */
export function readerPositionForThumb(page, mode) {
  if (!page || page.isCover) return 0;
  const index = Math.max(0, page.number - 1);
  return mode === "single" ? 1 + index : 1 + Math.floor(index / 2);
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
  if (!visible.length) return "";
  if (visible[0].isCover) return "Cover";
  if (total <= 0) return "";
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
