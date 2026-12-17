import "@fontsource/fredoka/latin-600.css";
import "@fontsource/fredoka/latin-700.css";
import "@fontsource/nunito/latin-700.css";
import "@fontsource/nunito/latin-800.css";
import { book } from "./book.js";
import {
  NARROW_QUERY,
  STORAGE_KEY,
  chapterHeading,
  clampPosition,
  coverPage,
  flattenChapters,
  modeFromStorage,
  pageStatus,
  pagesAtReader,
  positionForModeReader,
  readerPositionCount,
  readerPositionForThumb,
  stepPosition,
} from "./reader-model.js";
import "./style.css";

const pages = flattenChapters(book);
const cover = coverPage(book);
const previewPages = cover ? [cover, ...pages] : pages;
const total = pages.length;
const narrowQuery = window.matchMedia(NARROW_QUERY);

const state = {
  mode: "spread",
  explicit: false,
  position: 0,
  anim: null,
  pending: 0,
  animTimer: 0,
  animToken: 0,
};

const preloaded = new Set();

function readSavedMode() {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeMode(mode) {
  try {
    sessionStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* private mode and blocked storage still leave the choice for this view */
  }
}

function currentRoute() {
  const hash = (location.hash || "#/").replace(/^#/, "");
  return hash === "/read" ? "read" : "shelf";
}

function el(tag, props = {}) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = String(value);
    else if (key === "children") {
      for (const child of value) node.append(child);
    } else if (key.startsWith("on")) {
      node.addEventListener(key.slice(2), value);
    } else {
      node.setAttribute(key, value === true ? "" : String(value));
    }
  }
  return node;
}

function preload(src) {
  if (!src || preloaded.has(src)) return;
  preloaded.add(src);
  const img = new Image();
  img.decoding = "async";
  img.src = src;
}

function preloadAround(position) {
  for (const slot of [-1, 0, 1, 2]) {
    for (const page of pagesAtReader(pages, cover, state.mode, position + slot)) {
      preload(page.src);
    }
  }
}

function visibleNow() {
  return pagesAtReader(pages, cover, state.mode, state.position);
}

function coverInvolved() {
  if (state.anim) return state.anim.from === 0 || state.anim.to === 0;
  return state.position === 0;
}

function atStart() {
  return state.position <= 0;
}

function atEnd() {
  const count = readerPositionCount(total, state.mode);
  return count === 0 || state.position >= count - 1;
}

function finishAnim(token) {
  if (token !== state.animToken || !state.anim) return;
  window.clearTimeout(state.animTimer);
  state.position = state.anim.to;
  state.anim = null;
  const pending = state.pending;
  state.pending = 0;
  render();
  if (pending) requestTurn(pending);
}

function requestTurn(delta) {
  if (currentRoute() !== "read") return;
  if (state.anim) {
    state.pending = Math.sign(delta);
    return;
  }
  const count = readerPositionCount(total, state.mode);
  const next = stepPosition(state.position, delta, count);
  if (next === state.position) return;
  const token = state.animToken + 1;
  state.animToken = token;
  state.anim = {
    direction: delta > 0 ? "forward" : "back",
    from: state.position,
    to: next,
  };
  preloadAround(next);
  render();
  const mover = document.querySelector(".leaf, .flipper");
  const done = (event) => {
    if (event.target !== mover) return;
    if (!["flip-forward", "flip-back", "turn-forward", "turn-back"].includes(event.animationName)) {
      return;
    }
    finishAnim(token);
  };
  mover?.addEventListener("animationend", done);
  state.animTimer = window.setTimeout(() => finishAnim(token), 1200);
}

function setMode(mode, { explicit }) {
  if (mode !== "single" && mode !== "spread") return;
  if (state.anim) {
    window.clearTimeout(state.animTimer);
    state.position = state.anim.to;
    state.animToken += 1;
    state.anim = null;
    state.pending = 0;
  }
  if (mode === state.mode) {
    if (explicit) {
      state.explicit = true;
      writeMode(mode);
    }
    return;
  }
  const nextPosition = clampPosition(
    positionForModeReader(state.mode, mode, state.position),
    readerPositionCount(total, mode),
  );
  state.mode = mode;
  state.position = nextPosition;
  if (explicit) {
    state.explicit = true;
    writeMode(mode);
  }
  preloadAround(state.position);
  render();
}

function openBook() {
  location.hash = "#/read";
}

function jumpToPage(page) {
  if (currentRoute() !== "read") return;
  if (state.anim) {
    window.clearTimeout(state.animTimer);
    state.position = state.anim.to;
    state.animToken += 1;
    state.anim = null;
    state.pending = 0;
  }
  const next = clampPosition(
    readerPositionForThumb(page, state.mode),
    readerPositionCount(total, state.mode),
  );
  if (next === state.position) return;
  state.position = next;
  preloadAround(state.position);
  render();
}

function scrollPreviewIntoView() {
  const current = document.querySelector(".preview-thumb.is-current");
  if (!current) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  current.scrollIntoView({
    inline: "center",
    block: "nearest",
    behavior: reduce ? "auto" : "smooth",
  });
}

function renderPreview() {
  const active = pagesAtReader(
    pages,
    cover,
    state.mode,
    state.anim ? state.anim.to : state.position,
  );
  const activeSrc = new Set(active.map((page) => page.src));
  return el("nav", {
    class: "preview-strip",
    "aria-label": "Page previews",
    children: [
      el("div", {
        class: "preview-scroller",
        children: previewPages.map((page, index) => {
          const current = activeSrc.has(page.src);
          const label = page.isCover
            ? `${book.title}, front cover`
            : `Page ${page.number} of ${total}`;
          return el("button", {
            class: current ? "preview-thumb is-current" : "preview-thumb",
            type: "button",
            "data-focus-id": `preview-${index}`,
            "aria-label": current ? `${label}, current` : `Go to ${label}`,
            "aria-current": current ? "page" : "false",
            onclick: () => jumpToPage(page),
            children: [
              el("img", {
                src: page.src,
                alt: "",
                width: "1024",
                height: "1536",
                draggable: "false",
                loading: "lazy",
              }),
            ],
          });
        }),
      }),
    ],
  });
}

function pageFace(page, { hidden }) {
  if (!page) {
    return el("div", { class: "page page-blank", "aria-hidden": "true" });
  }
  const alt = page.isCover
    ? `${book.title}, front cover`
    : `${page.chapterLabel}, page ${page.number} of ${total}`;
  return el("div", {
    class: "page",
    children: [
      el("img", {
        src: page.src,
        width: "1024",
        height: "1536",
        alt: hidden ? "" : alt,
        draggable: "false",
      }),
    ],
  });
}

function bookHalf(side, children, hasLeaf) {
  return el("div", {
    class: `half ${side}${hasLeaf ? " has-leaf" : ""}`,
    children,
  });
}

function turningPage(className, page) {
  return el("div", {
    class: className,
    "aria-hidden": "true",
    children: [pageFace(page, { hidden: true })],
  });
}

function spreadView(left, right, hidden) {
  return el("div", {
    class: "open-book",
    children: [
      bookHalf("left", [pageFace(left, { hidden })]),
      bookHalf("right", [pageFace(right, { hidden })]),
    ],
  });
}

function spreadTurn(fromPages, toPages, forward) {
  const fromLeft = fromPages[0] || null;
  const fromRight = fromPages[1] || null;
  const toLeft = toPages[0] || null;
  const toRight = toPages[1] || null;
  if (forward) {
    return el("div", {
      class: "open-book",
      children: [
        bookHalf("left", [
          pageFace(fromLeft, { hidden: true }),
          turningPage("arrival forward", toLeft),
        ], true),
        bookHalf("right", [
          pageFace(toRight, { hidden: true }),
          turningPage("leaf forward", fromRight),
        ], true),
      ],
    });
  }
  return el("div", {
    class: "open-book",
    children: [
      bookHalf("left", [
        pageFace(toLeft, { hidden: true }),
        turningPage("leaf back", fromLeft),
      ], true),
      bookHalf("right", [
        pageFace(fromRight, { hidden: true }),
        turningPage("arrival back", toRight),
      ], true),
    ],
  });
}

function singleView(page, hidden) {
  return el("div", {
    class: "single",
    children: [pageFace(page, { hidden })],
  });
}

function renderSheet() {
  const mode = coverInvolved() ? "single" : state.mode;
  const ratio = mode === "spread" ? "2060 / 1536" : "1024 / 1536";
  const aspectW = mode === "spread" ? "1.3411458333" : "0.6666666667";
  const sheetStyle = `aspect-ratio: ${ratio}; --aspect-w: ${aspectW}`;
  const visible = visibleNow();
  if (mode === "spread") {
    const spread = state.anim
      ? spreadTurn(
          pagesAtReader(pages, cover, "spread", state.anim.from),
          pagesAtReader(pages, cover, "spread", state.anim.to),
          state.anim.direction === "forward",
        )
      : spreadView(visible[0], visible[1], false);
    return el("div", {
      class: state.anim ? "sheet is-turning" : "sheet",
      style: sheetStyle,
      children: [spread],
    });
  }
  if (!state.anim) {
    return el("div", {
      class: "sheet",
      style: sheetStyle,
      children: [singleView(visible[0], false)],
    });
  }
  const fromPages = pagesAtReader(pages, cover, "single", state.anim.from);
  const toPages = pagesAtReader(pages, cover, "single", state.anim.to);
  const forward = state.anim.direction === "forward";
  return el("div", {
    class: "sheet is-turning",
    style: sheetStyle,
    children: [
      el("div", {
        class: "layer underlay",
        children: [singleView((forward ? toPages : fromPages)[0], true)],
      }),
      el("div", {
        class: `layer flipper ${forward ? "forward" : "back"}`,
        "aria-hidden": "true",
        children: [singleView((forward ? fromPages : toPages)[0], true)],
      }),
    ],
  });
}

function renderShelf() {
  const chapterCount = book.chapters.length;
  const chapterLine =
    chapterCount === 1 ? book.chapters[0].label : `${chapterCount} chapters`;
  return el("div", {
    class: "home",
    children: [
      el("section", {
        class: "hero",
        children: [
          el("h1", {
            class: "hero-logo",
            children: [
              el("img", {
                src: book.logo,
                alt: book.title,
                width: "2172",
                height: "724",
              }),
            ],
          }),
          el("div", {
            class: "hero-scene",
            children: [
              el("img", {
                class: "hero-bg",
                src: book.hero.background,
                alt: "",
                width: "1672",
                height: "941",
              }),
              el("div", {
                class: "parallax girls",
                children: [
                  el("div", {
                    class: "float",
                    children: [
                      el("img", {
                        src: book.hero.girls,
                        alt: "",
                        width: "3840",
                        height: "2160",
                      }),
                    ],
                  }),
                ],
              }),
              el("div", {
                class: "parallax boys",
                children: [
                  el("div", {
                    class: "float",
                    children: [
                      el("img", {
                        src: book.hero.boys,
                        alt: "",
                        width: "3840",
                        height: "2160",
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      el("section", {
        class: "catalog",
        children: [
          el("h2", { text: "Novels" }),
          el("ul", {
            class: "novel-list",
            "aria-label": "Novels",
            children: [
              el("li", {
                children: [
                  el("button", {
                    class: "book",
                    type: "button",
                    "data-focus-id": "open-book",
                    "aria-label": `Read ${book.title}, ${chapterLine}`,
                    onclick: openBook,
                    children: [
                      el("span", {
                        class: "book-cover",
                        children: [
                          el("img", {
                            src: book.cover,
                            alt: "",
                            width: "1024",
                            height: "1536",
                          }),
                        ],
                      }),
                      el("span", {
                        class: "book-caption",
                        children: [
                          el("span", { class: "book-title", text: book.title }),
                          el("span", { class: "book-label", text: chapterLine }),
                          el("span", {
                            class: "book-pages",
                            text: `${total} ${total === 1 ? "page" : "pages"}`,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function renderReader() {
  const visible = visibleNow();
  const status = pageStatus(visible, total);
  const heading = chapterHeading(visible) || book.chapters[0]?.label || "";
  const numbers = visible.map((page) => page.number).join(",");
  return el("div", {
    class: "reader",
    "data-mode": state.mode,
    "data-position": String(state.position),
    "data-cover": visible[0]?.isCover ? "true" : "false",
    "data-pages": numbers,
    children: [
      el("header", {
        class: "reader-bar",
        children: [
          el("a", {
            class: "back",
            href: "#/",
            "data-focus-id": "back-shelf",
            text: "Shelf",
          }),
          el("div", {
            class: "reader-title",
            children: [
              el("strong", { text: book.title }),
              el("span", { text: heading }),
            ],
          }),
          el("p", {
            class: "page-status",
            "aria-live": "polite",
            text: status,
          }),
          el("div", {
            class: "mode-toggle",
            role: "group",
            "aria-label": "Pages on screen",
            children: [
              el("button", {
                type: "button",
                class: state.mode === "single" ? "is-active" : "",
                "aria-pressed": state.mode === "single" ? "true" : "false",
                "data-focus-id": "mode-single",
                text: "One page",
                onclick: () => setMode("single", { explicit: true }),
              }),
              el("button", {
                type: "button",
                class: state.mode === "spread" ? "is-active" : "",
                "aria-pressed": state.mode === "spread" ? "true" : "false",
                "data-focus-id": "mode-spread",
                text: "Two pages",
                onclick: () => setMode("spread", { explicit: true }),
              }),
            ],
          }),
        ],
      }),
      el("div", {
        class: "stage",
        children: [
          el("button", {
            class: "turn turn-prev",
            type: "button",
            "data-focus-id": "prev",
            "aria-label": state.mode === "spread" ? "Previous pages" : "Previous page",
            disabled: atStart(),
            onclick: () => requestTurn(-1),
            children: [el("span", { "aria-hidden": "true", text: "‹" })],
          }),
          el("div", { class: "stage-fit", children: [renderSheet()] }),
          el("button", {
            class: "turn turn-next",
            type: "button",
            "data-focus-id": "next",
            "aria-label": state.mode === "spread" ? "Next pages" : "Next page",
            disabled: atEnd(),
            onclick: () => requestTurn(1),
            children: [el("span", { "aria-hidden": "true", text: "›" })],
          }),
        ],
      }),
      renderPreview(),
    ],
  });
}

function render() {
  const focusId = document.activeElement?.getAttribute?.("data-focus-id");
  const app = document.querySelector("#app");
  app.replaceChildren(currentRoute() === "read" ? renderReader() : renderShelf());
  document.title =
    currentRoute() === "read" ? `${book.title} — ${chapterHeading(visibleNow()) || "Reading"}` : book.title;
  if (focusId) {
    document.querySelector(`[data-focus-id="${focusId}"]`)?.focus();
  }
  if (currentRoute() === "read") {
    preloadAround(state.position);
    requestAnimationFrame(scrollPreviewIntoView);
  } else {
    updateHero();
  }
}

function updateHero() {
  const hero = document.querySelector(".hero");
  if (!hero) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const y = Math.max(0, -hero.getBoundingClientRect().top);
  const p = Math.min(y / (hero.offsetHeight || 1), 1);
  const bg = hero.querySelector(".hero-bg");
  const girls = hero.querySelector(".parallax.girls");
  const boys = hero.querySelector(".parallax.boys");
  const logo = hero.querySelector(".hero-logo");
  if (bg) bg.style.transform = `translate3d(0, ${y * 0.18}px, 0) scale(1.06)`;
  if (girls) girls.style.transform = `translate3d(${-p * 36}px, ${y * 0.05}px, 0)`;
  if (boys) boys.style.transform = `translate3d(${p * 36}px, ${y * 0.04}px, 0)`;
  if (logo) logo.style.transform = `translate3d(0, ${y * -0.08}px, 0)`;
}

window.addEventListener("scroll", () => {
  if (currentRoute() !== "shelf") return;
  requestAnimationFrame(updateHero);
}, { passive: true });

let route = currentRoute();

function boot() {
  const saved = readSavedMode();
  state.explicit = saved === "single" || saved === "spread";
  state.mode = modeFromStorage(saved, narrowQuery.matches);
  route = currentRoute();
  render();
}

window.addEventListener("hashchange", () => {
  const next = currentRoute();
  if (next === "read" && route !== "read") {
    state.position = 0;
    if (state.anim) {
      window.clearTimeout(state.animTimer);
      state.position = state.anim.to;
      state.animToken += 1;
      state.anim = null;
      state.pending = 0;
    }
  }
  route = next;
  render();
});

window.addEventListener("keydown", (event) => {
  if (currentRoute() !== "read") return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    event.preventDefault();
    requestTurn(1);
  } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    event.preventDefault();
    requestTurn(-1);
  }
});

narrowQuery.addEventListener("change", (event) => {
  if (state.explicit) return;
  setMode(event.matches ? "single" : "spread", { explicit: false });
});

boot();
