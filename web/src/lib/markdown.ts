/**
 * Notes' Markdown made ready to show, as the desktop app does: checklist items
 * ("- [ ] task") as boxes, since plain Markdown has none, and a line break
 * before each labelled field of a list item (the "**Moved by:**" lines of
 * board minutes), which Markdown would otherwise run together.
 */
export const forDisplay = (markdown: string) =>
  markdown
    .replace(/\n([ \t]+\*\*[^*\n]+:\*\*)/g, "  \n$1")
    .replace(/^(\s*[-*]\s+)\[ \]\s+/gm, "$1☐ ")
    .replace(/^(\s*[-*]\s+)\[[xX]\]\s+/gm, "$1☑ ");
