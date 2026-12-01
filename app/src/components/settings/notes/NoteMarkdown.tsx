import React from "react";
import ReactMarkdown, { type Components } from "react-markdown";

const components: Components = {
  h1: ({ children }) => (
    <h3 className="text-base font-semibold text-text mt-3">{children}</h3>
  ),
  h2: ({ children }) => (
    <h3 className="text-sm font-semibold text-text mt-4 first:mt-0">
      {children}
    </h3>
  ),
  h3: ({ children }) => (
    <h4 className="text-sm font-medium text-text mt-3">{children}</h4>
  ),
  p: ({ children }) => (
    <p className="text-sm leading-relaxed text-text">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="list-disc space-y-1 ps-5 text-sm leading-relaxed text-text">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal space-y-1 ps-5 text-sm leading-relaxed text-text">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-1 marker:text-ink-3">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-text">{children}</strong>
  ),
  code: ({ children }) => (
    <code className="rounded bg-wash px-1 text-[13px]">{children}</code>
  ),
  // Notes never link anywhere; show the text only.
  a: ({ children }) => <span>{children}</span>,
};

/**
 * Checklist items ("- [ ] task") as boxes, since plain Markdown has none, and
 * a line break before each labelled field of a list item (the "**Moved by:**"
 * lines of board minutes), which Markdown would otherwise run together.
 */
const withCheckboxes = (markdown: string) =>
  markdown
    .replace(/\n([ \t]+\*\*[^*\n]+:\*\*)/g, "  \n$1")
    .replace(/^(\s*[-*]\s+)\[ \]\s+/gm, "$1☐ ")
    .replace(/^(\s*[-*]\s+)\[[xX]\]\s+/gm, "$1☑ ");

export const NoteMarkdown: React.FC<{ markdown: string }> = ({ markdown }) => (
  <div className="space-y-2 select-text">
    <ReactMarkdown
      components={components}
      allowedElements={[
        "a",
        "blockquote",
        "br",
        "code",
        "em",
        "h1",
        "h2",
        "h3",
        "hr",
        "li",
        "ol",
        "p",
        "pre",
        "strong",
        "ul",
      ]}
    >
      {withCheckboxes(markdown)}
    </ReactMarkdown>
  </div>
);
