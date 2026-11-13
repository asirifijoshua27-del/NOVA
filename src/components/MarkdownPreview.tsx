"use client";

import { Fragment, type ReactNode } from "react";
import { marked, type Token, type Tokens } from "marked";

// Renders a deliberately small, practical subset of Markdown — headings
// (capped at H3), paragraphs, bold/italic, and bullet/numbered lists. No
// tables/images/code/blockquotes (out of scope for this phase). Builds real
// React elements from marked's structured tokens rather than injecting raw
// HTML, so there's no sanitization step needed.

function renderNode(token: Token, key: string): ReactNode {
  switch (token.type) {
    case "heading": {
      const depth = Math.min(token.depth, 3) as 1 | 2 | 3;
      const Tag = (`h${depth}`) as "h1" | "h2" | "h3";
      const sizeClass = depth === 1 ? "text-xl" : depth === 2 ? "text-lg" : "text-base";
      return (
        <Tag key={key} className={`${sizeClass} mt-4 font-bold text-white`}>
          {renderChildren(token.tokens, key)}
        </Tag>
      );
    }
    case "paragraph":
      return (
        <p key={key} className="mt-2 leading-relaxed text-white/85">
          {renderChildren(token.tokens, key)}
        </p>
      );
    case "list": {
      const ListTag = token.ordered ? "ol" : "ul";
      return (
        <ListTag key={key} className={`mt-2 ml-5 space-y-1 text-white/85 ${token.ordered ? "list-decimal" : "list-disc"}`}>
          {token.items.map((item: Tokens.ListItem, i: number) => (
            <li key={`${key}-${i}`}>{renderChildren(item.tokens, `${key}-${i}`)}</li>
          ))}
        </ListTag>
      );
    }
    case "strong":
      return <strong key={key}>{renderChildren(token.tokens, key)}</strong>;
    case "em":
      return <em key={key}>{renderChildren(token.tokens, key)}</em>;
    case "text":
      return token.tokens && token.tokens.length > 0 ? (
        <Fragment key={key}>{renderChildren(token.tokens, key)}</Fragment>
      ) : (
        <Fragment key={key}>{token.text}</Fragment>
      );
    case "space":
      return null;
    default:
      // Anything outside the supported subset degrades to its raw text
      // rather than disappearing or throwing.
      return "raw" in token && token.raw ? <Fragment key={key}>{token.raw}</Fragment> : null;
  }
}

function renderChildren(tokens: Token[] | undefined, keyPrefix: string): ReactNode[] {
  if (!tokens) return [];
  return tokens.map((t, i) => renderNode(t, `${keyPrefix}-${i}`));
}

export default function MarkdownPreview({ markdown }: { markdown: string }) {
  if (!markdown.trim()) {
    return <p className="mt-2 text-sm text-white/40">Nothing to preview yet.</p>;
  }
  const tokens = marked.lexer(markdown);
  return <div className="mt-2 rounded-lg border border-white/10 bg-white/5 p-4 font-serif">{renderChildren(tokens, "t")}</div>;
}
