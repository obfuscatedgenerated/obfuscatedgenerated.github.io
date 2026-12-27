import {ANSI, strip_ansi} from "./ansi";

const {FG, STYLE} = ANSI;

const CODE_INDENT = "    ";
const RULE_WIDTH = 40;

// anything that could control the terminal, apart from new lines
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\x00-\x09\x0b-\x1f\x7f-\x9f]/g;

const HTML_ENTITIES: { [entity: string]: string } = {
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": "\"",
    "&#39;": "'",
    "&nbsp;": " ",
};

// what to put in place of html tags. ones that aren't here are left alone, as they may not be html (e.g. pkg add <name>)
const HTML_TAGS: { [tag: string]: {open: string, close: string} } = {
    b: {open: "**", close: "**"},
    strong: {open: "**", close: "**"},
    i: {open: "*", close: "*"},
    em: {open: "*", close: "*"},
    s: {open: "~~", close: "~~"},
    del: {open: "~~", close: "~~"},
    code: {open: "`", close: "`"},
    kbd: {open: "`", close: "`"},
    h1: {open: "\n# ", close: "\n"},
    h2: {open: "\n## ", close: "\n"},
    h3: {open: "\n### ", close: "\n"},
    h4: {open: "\n#### ", close: "\n"},
    h5: {open: "\n##### ", close: "\n"},
    h6: {open: "\n###### ", close: "\n"},
    summary: {open: "\n**", close: "**\n"},
    li: {open: "\n- ", close: ""},
    br: {open: "\n", close: "\n"},
    hr: {open: "\n\n---\n", close: ""},
    p: {open: "\n", close: "\n"},
    div: {open: "\n", close: "\n"},
    center: {open: "\n", close: "\n"},
    details: {open: "\n", close: "\n"},
    ul: {open: "\n", close: "\n"},
    ol: {open: "\n", close: "\n"},
    span: {open: "", close: ""},
    sub: {open: "", close: ""},
    sup: {open: "", close: ""},
    picture: {open: "", close: ""},
    source: {open: "", close: ""},
};

// code is matched too, so that tags inside it are skipped
const CODE_OR_HTML = /(?<code>(?<ticks>`+)[^`]+?\k<ticks>)|<!--[\s\S]*?-->|<(?<slash>\/?)(?<tag>[a-z][a-z0-9]*)(?<attributes>(?:\s[^<>]*)?)\/?>/gi;

const get_attribute = (attributes: string, name: string): string =>
    new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(attributes)?.[1] ?? "";

const html_to_markdown = (text: string): string => {
    // where each open link goes, as markdown puts that after the text
    const link_urls: string[] = [];

    return text.replace(CODE_OR_HTML, (match, ...rest) => {
        const {code, slash, tag, attributes} = rest.at(-1) as Record<string, string | undefined>;

        if (code !== undefined) {
            return match;
        }

        // a comment
        if (tag === undefined) {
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

// turns a style on for some text. if something inside turned it off, it is turned back on afterwards
const apply_style = (on: string, off: string, text: string): string => `${on}${text.replaceAll(off, off + on)}${off}`;

// the first one that matches wins, so code and urls are never styled inside
const INLINE = new RegExp([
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
    /(?<entity>&(?:amp|lt|gt|quot|#39|nbsp);)/,
].map((pattern) => pattern.source).join("|"), "g");

const render_inline = (text: string): string => text.replace(INLINE, (match, ...rest) => {
    const groups = rest.at(-1) as Record<string, string | undefined>;
    const bold = groups.bold ?? groups.bold_line;
    const italic = groups.italic ?? groups.italic_line;

    if (groups.code !== undefined) {
        return apply_style(FG.yellow, FG.reset, groups.code);
    }

    if (groups.escaped !== undefined) {
        return groups.escaped;
    }

    if (groups.image !== undefined) {
        return groups.image === "" ? "" : apply_style(FG.gray, FG.reset, `[${groups.image}]`);
    }

    if (groups.link !== undefined && groups.url !== undefined) {
        const link = apply_style(STYLE.underline, STYLE.no_underline, render_inline(groups.link));

        // links to other parts of the page or repo don't lead anywhere from here
        const is_useful = /^(https?:|mailto:)/i.test(groups.url) && groups.url !== groups.link;
        return is_useful ? `${link} ${apply_style(FG.gray, FG.reset, `(${groups.url})`)}` : link;
    }

    if (bold !== undefined) {
        return apply_style(STYLE.bold, STYLE.no_bold_or_dim, render_inline(bold));
    }

    if (italic !== undefined) {
        return apply_style(STYLE.italic, STYLE.no_italic, render_inline(italic));
    }

    if (groups.strike !== undefined) {
        return apply_style(STYLE.strikethrough, STYLE.no_strikethrough, render_inline(groups.strike));
    }

    if (groups.entity !== undefined) {
        return HTML_ENTITIES[groups.entity];
    }

    return match;
});

// breaks a line on spaces to fit the width. the lines after the first start with their own indent (e.g. to line up with a list item)
const wrap = (line: string, width: number, first_indent: string, next_indent: string): string[] => {
    const lines: string[] = [];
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

const render_text = (text: string, width: number): string[] => {
    const lines = html_to_markdown(text).split("\n");
    const output: string[] = [];

    for (const [line_index, raw_line] of lines.entries()) {
        const line = raw_line.trimEnd();

        // a line of = or - under some text makes it a heading
        const is_underlined = /^\s{0,3}\S/.test(line) && !/^\s*([-*+>|#]|\d+[.)]\s)/.test(line) && /^(=+|--+)\s*$/.test(lines[line_index + 1] ?? "");
        const is_underline = /^(=+|--+)$/.test(line) && output.at(-1) !== undefined && output.at(-1) !== "" && !/^\s*([-*+>|#]|\d+[.)]\s)/.test(lines[line_index - 1] ?? "");
        if (is_underline) {
            continue;
        }

        const heading = is_underlined ? line.trim() : /^\s{0,3}#{1,6}\s+(.*?)\s*#*$/.exec(line)?.[1];
        if (heading !== undefined) {
            const styled = apply_style(STYLE.bold, STYLE.no_bold_or_dim, apply_style(FG.cyan, FG.reset, render_inline(heading)));
            output.push(...wrap(styled, width, "", ""));
            continue;
        }

        if (/^\s*([-*_])(\s*\1){2,}$/.test(line)) {
            output.push(apply_style(FG.gray, FG.reset, "─".repeat(Math.min(width, RULE_WIDTH))));
            continue;
        }

        // tables only line up if they are left alone
        if (/^\s*\|/.test(line)) {
            output.push(line);
            continue;
        }

        const quote = /^\s*>\s?(.*)$/.exec(line);
        if (quote) {
            const bar = `${apply_style(FG.gray, FG.reset, "│")} `;
            output.push(...wrap(apply_style(FG.gray, FG.reset, render_inline(quote[1])), width, bar, bar));
            continue;
        }

        const item = /^(\s*)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/.exec(line);
        if (item) {
            const [, indent, marker, checked, content] = item;

            let bullet = /\d/.test(marker) ? marker : "•";
            if (checked !== undefined) {
                bullet = checked === " " ? "☐" : "☑";
            }

            output.push(...wrap(render_inline(content), width, `${indent}${bullet} `, `${indent}${" ".repeat(bullet.length + 1)}`));
            continue;
        }

        const indent = /^\s*/.exec(line)![0];
        output.push(...wrap(render_inline(line.trimStart()), width, indent, indent));
    }

    return output;
};

/**
 * Styles markdown for the terminal, including the html that is common in readmes. Plain text is mostly left as it is.
 * The text doesn't have to be trusted, as anything in it that could control the terminal is removed.
 *
 * @param text The markdown.
 * @param width How many columns to fit it into. Code and tables aren't wrapped.
 */
export const render_markdown = (text: string, width = Infinity): string => {
    const lines = text.replace(/\r\n?/g, "\n").replaceAll("\t", CODE_INDENT).replace(CONTROL_CHARACTERS, "").split("\n");
    const output: string[] = [];

    // text is styled in blocks, as html can be spread over several lines
    let text_lines: string[] = [];
    const finish_text = () => {
        output.push(...render_text(text_lines.join("\n"), width));
        text_lines = [];
    };

    let code_fence: string | null = null;
    for (const line of lines) {
        const fence = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];

        if (code_fence !== null) {
            // the end has to be the same as the start, so code can contain a shorter one
            if (fence?.startsWith(code_fence) && line.trim() === fence) {
                code_fence = null;
            } else {
                output.push(`${CODE_INDENT}${apply_style(FG.yellow, FG.reset, line)}`);
            }
        } else if (fence !== undefined) {
            finish_text();
            code_fence = fence;
        } else {
            text_lines.push(line);
        }
    }
    finish_text();

    // html leaves empty lines behind where its tags were
    return output.join("\n").replace(/\n(?:[ ]*\n){2,}/g, "\n\n").replace(/^(?:[ ]*\n)+|\s+$/g, "");
};