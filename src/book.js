/**
 * The whole book lives here.
 *
 * Add a later chapter by appending to `chapters`:
 *   { id: "chapter-two", label: "Chapter Two", pages: [asset("chapter-two/page-01.png")] }
 * Put the image files in `public/` so those paths resolve.
 * `cover` is the one image used on the shelf. Replace that path to change it.
 *
 * Paths stay relative to the site root so the same build works on a custom
 * domain and under GitHub Pages at /just-super/.
 */
function asset(path) {
  const base = import.meta.env.BASE_URL || "/";
  return `${base}${path.replace(/^\//, "")}`;
}

export const book = {
  title: "Just Super",
  cover: asset("covers/just-super.png"),
  logo: asset("brand/logo.png"),
  hero: {
    background: asset("brand/hero-background.png"),
    girls: asset("brand/hero-girls.png"),
    boys: asset("brand/hero-boys.png"),
  },
  chapters: [
    {
      id: "intro",
      label: "Introduction",
      pages: [
        asset("intro/page-01.png"),
        asset("intro/page-02.png"),
      ],
    },
    {
      id: "chapter-one",
      label: "Chapter One",
      pages: [
        asset("chapter-one/page-01.png"),
        asset("chapter-one/page-02.png"),
        asset("chapter-one/page-03.png"),
        asset("chapter-one/page-04.png"),
        asset("chapter-one/page-05.png"),
        asset("chapter-one/page-06.png"),
        asset("chapter-one/page-07.png"),
        asset("chapter-one/page-08.png"),
        asset("chapter-one/page-09.png"),
        asset("chapter-one/page-10.png"),
        asset("chapter-one/page-11.png"),
        asset("chapter-one/page-12.png"),
      ],
    },
    {
      id: "chapter-two",
      label: "Chapter Two",
      pages: [
        asset("chapter-two/page-01.png"),
        asset("chapter-two/page-02.png"),
        asset("chapter-two/page-03.png"),
        asset("chapter-two/page-04.png"),
        asset("chapter-two/page-05.png"),
        asset("chapter-two/page-06.png"),
        asset("chapter-two/page-07.png"),
        asset("chapter-two/page-08.png"),
        asset("chapter-two/page-09.png"),
        asset("chapter-two/page-10.png"),
      ],
    },
  ],
};
