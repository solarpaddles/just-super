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
  flattenChapters,
  modeFromStorage,
  pageStatus,
  pagesAt,
  positionCount,
  positionForMode,
  stepPosition,
} from "./reader-model.js";
import "./style.css";

const pages = flattenChapters(book);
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
    for (const page of pagesAt(pages, state.mode, position + slot)) {
      preload(page.src);
    }
  }
}

function visibleNow() {
  return pagesAt(pages, state.mode, state.position);
}

function atStart() {
  return state.position <= 0;
}

function atEnd() {
  const count = positionCount(total, state.mode);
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
  const count = positionCount(total, state.mode);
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
  const flipper = document.querySelector(".flipper");
  const done = (event) => {
    if (event.target !== flipper) return;
    if (event.animationName !== "turn-forward" && event.animationName !== "turn-back") {
      return;
    }
    finishAnim(token);
  };
  flipper?.addEventListener("animationend", done);
  state.animTimer = window.setTimeout(() => finishAnim(token), 1000);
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
    positionForMode(state.mode, mode, state.position),
    positionCount(total, mode),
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

function pageNodes(list, { hidden }) {
  const slots = state.mode === "spread" ? 2 : 1;
  const cells = [];
  for (let i = 0; i < slots; i += 1) {
    const page = list[i];
    if (!page) {
      cells.push(el("div", { class: "page page-blank", "aria-hidden": "true" }));
      continue;
    }
    cells.push(
      el("div", {
        class: "page",
        children: [
          el("img", {
            src: page.src,
            width: "1024",
            height: "1536",
            alt: hidden
              ? ""
              : `${page.chapterLabel}, page ${page.number} of ${total}`,
            draggable: "false",
          }),
        ],
      }),
    );
  }
  return el("div", {
    class: slots === 2 ? "spread" : "single",
    children: cells,
  });
}

function renderSheet() {
  const ratio = state.mode === "spread" ? "2060 / 1536" : "1024 / 1536";
  const aspectW = state.mode === "spread" ? "1.3411458333" : "0.6666666667";
  const sheetStyle = `aspect-ratio: ${ratio}; --aspect-w: ${aspectW}`;
  if (!state.anim) {
    return el("div", {
      class: "sheet",
      style: sheetStyle,
      children: [pageNodes(visibleNow(), { hidden: false })],
    });
  }
  const fromPages = pagesAt(pages, state.mode, state.anim.from);
  const toPages = pagesAt(pages, state.mode, state.anim.to);
  const forward = state.anim.direction === "forward";
  const underlayPages = forward ? toPages : fromPages;
  const flipperPages = forward ? fromPages : toPages;
  return el("div", {
    class: "sheet is-turning",
    style: sheetStyle,
    children: [
      el("div", {
        class: "layer underlay",
        children: [pageNodes(underlayPages, { hidden: true })],
      }),
      el("div", {
        class: `layer flipper ${forward ? "forward" : "back"}`,
        "aria-hidden": "true",
        children: [pageNodes(flipperPages, { hidden: true })],
      }),
    ],
  });
}

function renderShelf() {
  const chapterCount = book.chapters.length;
  const chapterLine =
    chapterCount === 1 ? book.chapters[0].label : `${chapterCount} chapters`;
  return el("div", {
    class: "shelf-page",
    children: [
      el("div", { class: "awning", "aria-hidden": "true" }),
      el("header", {
        class: "site-header",
        children: [
          el("p", { class: "eyebrow", text: "A graphic novel" }),
          el("h1", { text: book.title }),
        ],
      }),
      el("div", {
        class: "sparkles",
        "aria-hidden": "true",
        children: [0, 1, 2, 3, 4].map((i) => el("span", { class: `star star-${i}` })),
      }),
      el("main", {
        class: "shelf-wrap",
        children: [
          el("div", {
            class: "shelf",
            role: "list",
            "aria-label": "Bookshelf",
            children: [
              el("div", {
                class: "book-slot",
                role: "listitem",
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
                  el("div", { class: "ledge", "aria-hidden": "true" }),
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
  if (currentRoute() === "read") preloadAround(state.position);
}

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
