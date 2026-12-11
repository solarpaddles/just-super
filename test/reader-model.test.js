import test from "node:test";
import assert from "node:assert/strict";
import {
  chapterHeading,
  clampPosition,
  flattenChapters,
  modeFromStorage,
  pageStatus,
  pagesAt,
  positionCount,
  positionForMode,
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
