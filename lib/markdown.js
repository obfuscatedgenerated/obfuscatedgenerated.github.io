import {
  ANSI,
  strip_ansi
} from "./chunk-J73UG7OU.js";
import "./chunk-77J4NURK.js";

// packages/lib/src/markdown.ts
var { FG, STYLE } = ANSI;
var CODE_INDENT = "    ";
var RULE_WIDTH = 40;
var CONTROL_CHARACTERS = /[\x00-\x09\x0b-\x1f\x7f-\x9f]/g;
var HTML_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " "
};
var HTML_TAGS = {
  b: { open: "**", close: "**" },
  strong: { open: "**", close: "**" },
  i: { open: "*", close: "*" },
  em: { open: "*", close: "*" },
  s: { open: "~~", close: "~~" },
  del: { open: "~~", close: "~~" },
  code: { open: "`", close: "`" },
  kbd: { open: "`", close: "`" },
  h1: { open: "\n# ", close: "\n" },
  h2: { open: "\n## ", close: "\n" },
  h3: { open: "\n### ", close: "\n" },
  h4: { open: "\n#### ", close: "\n" },
  h5: { open: "\n##### ", close: "\n" },
  h6: { open: "\n###### ", close: "\n" },
  summary: { open: "\n**", close: "**\n" },
  li: { open: "\n- ", close: "" },
  br: { open: "\n", close: "\n" },
  hr: { open: "\n\n---\n", close: "" },
  p: { open: "\n", close: "\n" },
  div: { open: "\n", close: "\n" },
  center: { open: "\n", close: "\n" },
  details: { open: "\n", close: "\n" },
  ul: { open: "\n", close: "\n" },
  ol: { open: "\n", close: "\n" },
  span: { open: "", close: "" },
  sub: { open: "", close: "" },
  sup: { open: "", close: "" },
  picture: { open: "", close: "" },
  source: { open: "", close: "" }
};
var CODE_OR_HTML = /(?<code>(?<ticks>`+)[^`]+?\k<ticks>)|<!--[\s\S]*?-->|<(?<slash>\/?)(?<tag>[a-z][a-z0-9]*)(?<attributes>(?:\s[^<>]*)?)\/?>/gi;
var get_attribute = (attributes, name) => new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(attributes)?.[1] ?? "";
var html_to_markdown = (text) => {
  const link_urls = [];
  return text.replace(CODE_OR_HTML, (match, ...rest) => {
    const { code, slash, tag, attributes } = rest.at(-1);
    if (code !== void 0) {
      return match;
    }
    if (tag === void 0) {
      return "";
    }
    const is_closing = slash === "/";
    switch (tag.toLowerCase()) {
      case "a":
        if (is_closing) {
          const url = link_urls.pop();
          return url ? `](${url})` : "";
        }
        link_urls.push(get_attribute(attributes ?? "", "href"));
        return link_urls.at(-1) ? "[" : "";
      case "img":
        return `![${get_attribute(attributes ?? "", "alt")}](image)`;
      default: {
        const replacement = HTML_TAGS[tag.toLowerCase()];
        if (!replacement) {
          return match;
        }
        return is_closing ? replacement.close : replacement.open;
      }
    }
  });
};
var apply_style = (on, off, text) => `${on}${text.replaceAll(off, off + on)}${off}`;
var INLINE = new RegExp([
  /(?<ticks>`+)(?<code>.+?)\k<ticks>/,
  /\\(?<escaped>[\\`*_{}[\]()#+\-.!~>|<])/,
  /!\[(?<image>[^\]]*)\]\([^)]*\)/,
  /\[(?<link>(?:!\[[^\]]*\]\([^)]*\)|[^[\]])+)\]\(\s*<?(?<url>[^\s)>]+)>?(?:\s+["'][^"']*["'])?\s*\)/,
  /(?<bare_url>https?:\/\/[^\s<>)\]]+)/,
  /\*\*(?=\S)(?<bold>.+?)(?<=\S)\*\*/,
  /(?<!\w)__(?=\S)(?<bold_line>.+?)(?<=\S)__(?!\w)/,
  /\*(?=[^\s*])(?<italic>.+?)(?<=\S)\*/,
  /(?<!\w)_(?=\S)(?<italic_line>.+?)(?<=\S)_(?!\w)/,
  /~~(?=\S)(?<strike>.+?)(?<=\S)~~/,
  /(?<entity>&(?:amp|lt|gt|quot|#39|nbsp);)/
].map((pattern) => pattern.source).join("|"), "g");
var render_inline = (text) => text.replace(INLINE, (match, ...rest) => {
  const groups = rest.at(-1);
  const bold = groups.bold ?? groups.bold_line;
  const italic = groups.italic ?? groups.italic_line;
  if (groups.code !== void 0) {
    return apply_style(FG.yellow, FG.reset, groups.code);
  }
  if (groups.escaped !== void 0) {
    return groups.escaped;
  }
  if (groups.image !== void 0) {
    return groups.image === "" ? "" : apply_style(FG.gray, FG.reset, `[${groups.image}]`);
  }
  if (groups.link !== void 0 && groups.url !== void 0) {
    const link = apply_style(STYLE.underline, STYLE.no_underline, render_inline(groups.link));
    const is_useful = /^(https?:|mailto:)/i.test(groups.url) && groups.url !== groups.link;
    return is_useful ? `${link} ${apply_style(FG.gray, FG.reset, `(${groups.url})`)}` : link;
  }
  if (bold !== void 0) {
    return apply_style(STYLE.bold, STYLE.no_bold_or_dim, render_inline(bold));
  }
  if (italic !== void 0) {
    return apply_style(STYLE.italic, STYLE.no_italic, render_inline(italic));
  }
  if (groups.strike !== void 0) {
    return apply_style(STYLE.strikethrough, STYLE.no_strikethrough, render_inline(groups.strike));
  }
  if (groups.entity !== void 0) {
    return HTML_ENTITIES[groups.entity];
  }
  return match;
});
var wrap = (line, width, first_indent, next_indent) => {
  const lines = [];
  let current = first_indent;
  let current_width = strip_ansi(first_indent).length;
  let is_empty = true;
  for (const word of line.split(" ")) {
    const word_width = strip_ansi(word).length;
    if (!is_empty && current_width + 1 + word_width > width) {
      lines.push(current);
      current = next_indent;
      current_width = strip_ansi(next_indent).length;
      is_empty = true;
    }
    current += is_empty ? word : ` ${word}`;
    current_width += is_empty ? word_width : word_width + 1;
    is_empty = false;
  }
  return [...lines, current];
};
var render_text = (text, width) => {
  const lines = html_to_markdown(text).split("\n");
  const output = [];
  for (const [line_index, raw_line] of lines.entries()) {
    const line = raw_line.trimEnd();
    const is_underlined = /^\s{0,3}\S/.test(line) && !/^\s*([-*+>|#]|\d+[.)]\s)/.test(line) && /^(=+|--+)\s*$/.test(lines[line_index + 1] ?? "");
    const is_underline = /^(=+|--+)$/.test(line) && output.at(-1) !== void 0 && output.at(-1) !== "" && !/^\s*([-*+>|#]|\d+[.)]\s)/.test(lines[line_index - 1] ?? "");
    if (is_underline) {
      continue;
    }
    const heading = is_underlined ? line.trim() : /^\s{0,3}#{1,6}\s+(.*?)\s*#*$/.exec(line)?.[1];
    if (heading !== void 0) {
      const styled = apply_style(STYLE.bold, STYLE.no_bold_or_dim, apply_style(FG.cyan, FG.reset, render_inline(heading)));
      output.push(...wrap(styled, width, "", ""));
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}$/.test(line)) {
      output.push(apply_style(FG.gray, FG.reset, "\u2500".repeat(Math.min(width, RULE_WIDTH))));
      continue;
    }
    if (/^\s*\|/.test(line)) {
      output.push(line);
      continue;
    }
    const quote = /^\s*>\s?(.*)$/.exec(line);
    if (quote) {
      const bar = `${apply_style(FG.gray, FG.reset, "\u2502")} `;
      output.push(...wrap(apply_style(FG.gray, FG.reset, render_inline(quote[1])), width, bar, bar));
      continue;
    }
    const item = /^(\s*)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/.exec(line);
    if (item) {
      const [, indent2, marker, checked, content] = item;
      let bullet = /\d/.test(marker) ? marker : "\u2022";
      if (checked !== void 0) {
        bullet = checked === " " ? "\u2610" : "\u2611";
      }
      output.push(...wrap(render_inline(content), width, `${indent2}${bullet} `, `${indent2}${" ".repeat(bullet.length + 1)}`));
      continue;
    }
    const indent = /^\s*/.exec(line)[0];
    output.push(...wrap(render_inline(line.trimStart()), width, indent, indent));
  }
  return output;
};
var render_markdown = (text, width = Infinity) => {
  const lines = text.replace(/\r\n?/g, "\n").replaceAll("	", CODE_INDENT).replace(CONTROL_CHARACTERS, "").split("\n");
  const output = [];
  let text_lines = [];
  const finish_text = () => {
    output.push(...render_text(text_lines.join("\n"), width));
    text_lines = [];
  };
  let code_fence = null;
  for (const line of lines) {
    const fence = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (code_fence !== null) {
      if (fence?.startsWith(code_fence) && line.trim() === fence) {
        code_fence = null;
      } else {
        output.push(`${CODE_INDENT}${apply_style(FG.yellow, FG.reset, line)}`);
      }
    } else if (fence !== void 0) {
      finish_text();
      code_fence = fence;
    } else {
      text_lines.push(line);
    }
  }
  finish_text();
  return output.join("\n").replace(/\n(?:[ ]*\n){2,}/g, "\n\n").replace(/^(?:[ ]*\n)+|\s+$/g, "");
};
export {
  render_markdown
};
