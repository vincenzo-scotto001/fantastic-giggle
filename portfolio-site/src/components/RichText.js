import React from 'react';
import '../styles/RichText.css';

// Renders the small slice of Markdown that language models tend to write:
// **bold**, *italic*, `code`, [links](https://...), paragraphs, line breaks,
// "-" / "1." lists and "#" headings (shown as a bold line). Everything is built
// as React elements from text, never as HTML, so model output can't inject
// markup; anything unrecognised (an unmatched asterisk, "5 * 3") stays as text.

// Earliest match wins; at the same position, earlier alternatives win
// (so **bold** is taken before *italic*). No lookbehind, for older Safari.
const INLINE = /(`[^`\n]+`)|(\*\*(?=\S)[\s\S]*?\S\*\*)|(\*(?=[^\s*])[^*\n]*?[^\s*]\*)|(\[[^\]\n]+\]\([^)\s]+\))/g;
const LINK = /^\[([^\]\n]+)\]\(([^)\s]+)\)$/;
const SAFE_URL = /^(https?:\/\/|mailto:)/i;

export function renderInline(text, keyPrefix = 'i') {
  const nodes = [];
  let last = 0;
  let n = 0;
  const key = () => `${keyPrefix}-${n++}`;
  const source = String(text);
  let match;
  // A fresh regex per call: recursion (bold inside a link, ...) keeps its own position.
  const re = new RegExp(INLINE.source, 'g');
  while ((match = re.exec(source)) !== null) {
    if (match.index > last) nodes.push(source.slice(last, match.index));
    const [token, code, bold, italic, link] = match;
    if (code) {
      nodes.push(<code key={key()}>{code.slice(1, -1)}</code>);
    } else if (bold) {
      nodes.push(<strong key={key()}>{renderInline(bold.slice(2, -2), `${keyPrefix}b${n}`)}</strong>);
    } else if (italic) {
      nodes.push(<em key={key()}>{renderInline(italic.slice(1, -1), `${keyPrefix}e${n}`)}</em>);
    } else if (link) {
      const [, label, href] = LINK.exec(link);
      if (SAFE_URL.test(href)) {
        const external = !/^mailto:/i.test(href);
        nodes.push(
          <a
            key={key()}
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
          >
            {renderInline(label, `${keyPrefix}a${n}`)}
          </a>
        );
      } else {
        nodes.push(...renderInline(label, `${keyPrefix}a${n}`));
      }
    } else {
      nodes.push(token);
    }
    last = match.index + token.length;
  }
  if (last < source.length) nodes.push(source.slice(last));
  return nodes;
}

const BULLET = /^[-*•]\s+(.*)$/;
const NUMBERED = /^(\d+)[.)]\s+(.*)$/;
const HEADING = /^#{1,6}\s+(.*)$/;
const RULE = /^(-{3,}|\*{3,}|_{3,})$/;

// Splits text into paragraphs, lists and headings.
export function parseBlocks(text) {
  const blocks = [];
  let para = [];
  let list = null;
  const flushPara = () => {
    if (para.length) blocks.push({ type: 'p', lines: para });
    para = [];
  };
  const flushList = () => {
    if (list) blocks.push(list);
    list = null;
  };

  for (const raw of String(text || '').replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line || RULE.test(line)) {
      flushPara();
      flushList();
      continue;
    }
    const bullet = BULLET.exec(line);
    const numbered = NUMBERED.exec(line);
    const heading = HEADING.exec(line);
    if (bullet || numbered) {
      flushPara();
      const ordered = Boolean(numbered);
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { type: 'list', ordered, start: ordered ? Number(numbered[1]) : 1, items: [] };
      }
      list.items.push(ordered ? numbered[2] : bullet[1]);
    } else if (heading) {
      flushPara();
      flushList();
      blocks.push({ type: 'heading', text: heading[1] });
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return blocks;
}

function RichText({ text, inline = false, as: Tag = 'div', className }) {
  if (inline) {
    return <>{renderInline(String(text || '').replace(/\s*\n\s*/g, ' '))}</>;
  }
  const blocks = parseBlocks(text);
  return (
    <Tag className={['rich-text', className].filter(Boolean).join(' ')}>
      {blocks.map((block, b) => {
        if (block.type === 'heading') {
          return (
            <p key={b} className="rich-heading">
              <strong>{renderInline(block.text, `h${b}`)}</strong>
            </p>
          );
        }
        if (block.type === 'list') {
          const List = block.ordered ? 'ol' : 'ul';
          return (
            <List key={b} start={block.ordered && block.start !== 1 ? block.start : undefined}>
              {block.items.map((item, i) => (
                <li key={i}>{renderInline(item, `l${b}-${i}`)}</li>
              ))}
            </List>
          );
        }
        return (
          <p key={b}>
            {block.lines.map((line, i) => (
              <React.Fragment key={i}>
                {i > 0 && <br />}
                {renderInline(line, `p${b}-${i}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </Tag>
  );
}

export default RichText;
