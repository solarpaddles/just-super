import test from "node:test";
import assert from "node:assert/strict";
import {
  chapterHeading,
  clampPosition,
  coverPage,
  flattenChapters,
  modeFromStorage,
  pageStatus,
  pagesAt,
  pagesAtReader,
  positionCount,
  positionForMode,
  positionForModeReader,
  readerPositionCount,
  readerPositionForThumb,
  stepPosition,
} from "../src/reader-model.js";

const book = {
  title: "Just Super",
  cover: "/covers/chapter-one.svg",
  chapters: [
    {
      id: "chapter-one",
      label: "Chapter One",
      pages: ["p1", "p2", "p3", "p4", "p5"],
    },
  ],
};

test("flattens chapters in reading order", () => {
  const pages = flattenChapters(book);
  assert.equal(pages.length, 5);
  assert.deepEqual(
    pages.map((page) => page.number),
    [1, 2, 3, 4, 5],
  );
  assert.equal(pages[0].src, "p1");
  assert.equal(pages[4].chapterLabel, "Chapter One");
});

test("spread and single position counts", () => {
  assert.equal(positionCount(12, "spread"), 6);
  assert.equal(positionCount(12, "single"), 12);
  assert.equal(positionCount(5, "spread"), 3);
  assert.equal(positionCount(0, "spread"), 0);
});

test("steps do not wrap at either end", () => {
  assert.equal(stepPosition(0, -1, 6), 0);
  assert.equal(stepPosition(5, 1, 6), 5);
  assert.equal(stepPosition(2, 1, 6), 3);
  assert.equal(stepPosition(2, -1, 6), 1);
  assert.equal(clampPosition(99, 6), 5);
  assert.equal(clampPosition(-4, 6), 0);
});

test("a spread shows the next two pages, left then right", () => {
  const pages = flattenChapters(book);
  assert.deepEqual(
    pagesAt(pages, "spread", 0).map((page) => page.src),
    ["p1", "p2"],
  );
  assert.deepEqual(
    pagesAt(pages, "spread", 2).map((page) => page.src),
    ["p5"],
  );
  assert.deepEqual(
    pagesAt(pages, "single", 3).map((page) => page.src),
    ["p4"],
  );
});

test("mode switch keeps the left-hand page in view", () => {
  assert.equal(positionForMode("spread", "single", 2), 4);
  assert.equal(positionForMode("single", "spread", 5), 2);
  assert.equal(positionForMode("single", "spread", 4), 2);
  assert.equal(positionForMode("spread", "spread", 1), 1);
});

test("narrow screens default to one page until a choice is saved", () => {
  assert.equal(modeFromStorage(null, true), "single");
  assert.equal(modeFromStorage(null, false), "spread");
  assert.equal(modeFromStorage("spread", true), "spread");
  assert.equal(modeFromStorage("single", false), "single");
  assert.equal(modeFromStorage("nope", true), "single");
});

test("status and chapter labels", () => {
  const pages = flattenChapters(book);
  assert.equal(pageStatus(pagesAt(pages, "spread", 0), 5), "Pages 1–2 of 5");
  assert.equal(pageStatus(pagesAt(pages, "single", 0), 5), "Page 1 of 5");
  assert.equal(chapterHeading(pagesAt(pages, "spread", 0)), "Chapter One");
});

test("the title pages open the book and Chapter One follows them", () => {
  const pages = flattenChapters({
    chapters: [
      { id: "intro", label: "Introduction", pages: ["title", "heroes"] },
      { id: "chapter-one", label: "Chapter One", pages: ["c1"] },
    ],
  });
  assert.deepEqual(
    pagesAt(pages, "spread", 0).map((page) => page.src),
    ["title", "heroes"],
  );
  assert.equal(pages[2].src, "c1");
  assert.equal(pages[2].chapterLabel, "Chapter One");
  assert.equal(chapterHeading(pagesAt(pages, "spread", 0)), "Introduction");
  assert.equal(chapterHeading(pagesAt(pages, "single", 2)), "Chapter One");
});

test("the reader opens on the cover, then the first interior spread", () => {
  const withCover = {
    cover: "/covers/just-super.png",
    chapters: [
      { id: "intro", label: "Introduction", pages: ["title", "heroes"] },
      { id: "chapter-one", label: "Chapter One", pages: ["c1"] },
    ],
  };
  const pages = flattenChapters(withCover);
  const cover = coverPage(withCover);
  assert.equal(cover.isCover, true);
  assert.equal(cover.src, "/covers/just-super.png");
  assert.equal(pages.length, 3);
  assert.equal(readerPositionCount(pages.length, "spread"), 3);
  assert.equal(readerPositionCount(pages.length, "single"), 4);
  assert.deepEqual(
    pagesAtReader(pages, cover, "spread", 0).map((page) => page.src),
    ["/covers/just-super.png"],
  );
  assert.equal(pagesAtReader(pages, cover, "spread", 0)[0].isCover, true);
  assert.deepEqual(
    pagesAtReader(pages, cover, "spread", 1).map((page) => page.src),
    ["title", "heroes"],
  );
  assert.deepEqual(
    pagesAtReader(pages, cover, "single", 1).map((page) => page.src),
    ["title"],
  );
  assert.equal(pageStatus(pagesAtReader(pages, cover, "spread", 0), pages.length), "Cover");
  assert.equal(pageStatus(pagesAtReader(pages, cover, "spread", 1), pages.length), "Pages 1–2 of 3");
  assert.equal(chapterHeading(pagesAtReader(pages, cover, "spread", 0)), "Cover");
  assert.equal(positionForModeReader("spread", "single", 0), 0);
  assert.equal(positionForModeReader("spread", "single", 1), 1);
  const spreadCount = readerPositionCount(pages.length, "spread");
  assert.equal(stepPosition(0, -1, spreadCount), 0);
  assert.equal(stepPosition(spreadCount - 1, 1, spreadCount), spreadCount - 1);
  assert.equal(readerPositionForThumb(cover, "spread"), 0);
  assert.equal(readerPositionForThumb(cover, "single"), 0);
  assert.equal(readerPositionForThumb(pages[0], "single"), 1);
  assert.equal(readerPositionForThumb(pages[1], "single"), 2);
  assert.equal(readerPositionForThumb(pages[0], "spread"), 1);
  assert.equal(readerPositionForThumb(pages[1], "spread"), 1);
  assert.equal(readerPositionForThumb(pages[2], "spread"), 2);
});

test("Chapter Two follows Chapter One and the last page does not wrap", () => {
  const twoChapters = {
    chapters: [
      { id: "chapter-one", label: "Chapter One", pages: ["c1a", "c1b"] },
      { id: "chapter-two", label: "Chapter Two", pages: ["c2a", "c2b", "c2c"] },
    ],
  };
  const pages = flattenChapters(twoChapters);
  assert.equal(pages.length, 5);
  assert.equal(pages[2].src, "c2a");
  assert.equal(pages[2].chapterLabel, "Chapter Two");
  assert.equal(pages[2].number, 3);
  assert.deepEqual(
    pagesAt(pages, "single", 2).map((page) => page.src),
    ["c2a"],
  );
  assert.deepEqual(
    pagesAt(pages, "spread", 1).map((page) => page.src),
    ["c2a", "c2b"],
  );
  assert.equal(chapterHeading(pagesAt(pages, "spread", 0)), "Chapter One");
  assert.equal(chapterHeading(pagesAt(pages, "spread", 1)), "Chapter Two");
  const singleCount = positionCount(pages.length, "single");
  const spreadCount = positionCount(pages.length, "spread");
  assert.equal(stepPosition(singleCount - 1, 1, singleCount), singleCount - 1);
  assert.equal(stepPosition(spreadCount - 1, 1, spreadCount), spreadCount - 1);
});
