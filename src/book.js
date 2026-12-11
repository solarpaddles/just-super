/**
 * The whole book lives here.
 *
 * Add a later chapter by appending to `chapters`:
 *   { id: "chapter-two", label: "Chapter Two", pages: ["/chapter-two/page-01.png"] }
 * Put the image files in `public/` so those paths resolve.
 * `cover` is the one image used on the shelf. Replace that path to change it.
 */
export const book = {
  title: "Just Super",
  cover: "/covers/just-super.png",
  logo: "/brand/logo.png",
  hero: {
    background: "/brand/hero-background.png",
    girls: "/brand/hero-girls.png",
    boys: "/brand/hero-boys.png",
  },
  chapters: [
    {
      id: "chapter-one",
      label: "Chapter One",
      pages: [
        "/chapter-one/page-01.png",
        "/chapter-one/page-02.png",
        "/chapter-one/page-03.png",
        "/chapter-one/page-04.png",
        "/chapter-one/page-05.png",
        "/chapter-one/page-06.png",
        "/chapter-one/page-07.png",
        "/chapter-one/page-08.png",
        "/chapter-one/page-09.png",
        "/chapter-one/page-10.png",
        "/chapter-one/page-11.png",
        "/chapter-one/page-12.png",
      ],
    },
  ],
};
