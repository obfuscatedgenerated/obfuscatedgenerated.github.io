import type { Program } from "@ollieos/kernel/types";

import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";

import { convert as convert_html_to_text } from "html-to-text";
import { parseDocument } from "htmlparser2";

const HTML_TAG_REGEX = /<\/?[a-z][\s\S]*>/i;

// modified from source: https://github.com/rbren/rss-parser/blob/master/lib/fields.js
const fields = { feed: {}, item: {} };

// known feed fields
fields.feed = {
    author: ["author", "creator"],
    publisher: ["dc:publisher", "publisher"],
    title: ["dc:title", "title"],
    description: "description",
    date: "pubDate",
    link: "link",
};

// known item fields
fields.item = {
    author: ["author", "creator"],
    date: ["dc:date", "date", "pubDate"],
    title: ["dc:title", "title"],
    link: "link",
    summary: "summary",
    description: ["content:encoded", "content", "description"],
};
// end source: https://github.com/rbren/rss-parser/blob/master/lib/fields.js

enum DocType {
    FEED,
    ITEM
}

// programs run in a worker, which has no DOMParser, so the feed is parsed with a library
type ParentNode = Pick<ReturnType<typeof parseDocument>, "children">;

// gets every element inside a node with a tag name, in the order they appear
const get_elements = (parent: ParentNode, tag_name: string): ParentNode[] =>
    parent.children.flatMap((child) => {
        if (!("children" in child)) {
            return [];
        }

        const inside = get_elements(child, tag_name);
        return "name" in child && child.name === tag_name ? [child, ...inside] : inside;
    });

const get_text = (parent: ParentNode): string =>
    parent.children.map((child) => {
        if ("children" in child) {
            return get_text(child);
        }

        return child.nodeType === 3 ? child.data : "";
    }).join("");

const get_field = (parent: ParentNode, doc_type: DocType, field: string): string | undefined => {
    // get the fields object
    const dict = doc_type === DocType.FEED ? fields.feed : fields.item;

    // check if the field is known (don't use in, it won't filter out __proto__ etc.)
    if (!Object.keys(dict).includes(field)) {
        return undefined;
    }

    // get the names the field can have
    const tag_names: string[] = [dict[field]].flat();

    // if the feed uses more than one of the names, concatenate the values
    const values = tag_names.map((tag_name) => get_elements(parent, tag_name)[0]).filter((element) => element !== undefined).map(get_text);
    return values.length > 0 ? values.join("") : undefined;
}


export default {
    name: "rss",
    description: "Reads from an RSS feed.",
    usage_suffix: "[-h] [url] [-m items] [-x]",
    arg_descriptions: {
        "Arguments:": {
            "url": "The URL to the XML feed (plaintext feed recommended, unless the HTML is basic). Defaults to https://blog.ollieg.codes/rss/feed.xml"
        },
        "Flags:": {
            "-h": "Print this help message.",
            "-m": "The maximum number of items to display. Defaults to no limit.",
            "-x": "Only display titles, links and publishing dates, not descriptions."
        }
    },
    compat: "3.0.0",
    gui: {
        display_name: "RSS Blog",
        starts_in_terminal_window: true,
        keep_terminal_open_after_run: "always"
    },
    // TODO: completion
    main: async (data) => {
        // extract from data to make code less verbose
        const { term } = data;

        // extract from ANSI to make code less verbose
        const { PREFABS, STYLE, FG } = ANSI;

        const {flags, positionals, exit_code} = await parse_args(data, {
            max_items: {flag: "-m", takes_value: true},
            no_content: "-x",
        });
        if (exit_code !== null) {
            return exit_code;
        }

        let max_items: number | undefined = undefined;
        if (flags.max_items !== undefined) {
            max_items = parseInt(flags.max_items);

            if (isNaN(max_items) || max_items < 0) {
                term.writeln(`${PREFABS.error}Invalid value for -m flag. Expected a positive integer.${STYLE.reset_all}`);
                return 1;
            }
        }

        const url = positionals[0] ?? "https://blog.ollieg.codes/rss/feed.xml";

        // validate url
        try {
            const proc_url = new URL(url);

            if (proc_url.protocol !== "http:" && proc_url.protocol !== "https:") {
                throw new Error("Invalid protocol");
            }
        } catch (e) {
            term.writeln(`${PREFABS.error}Invalid URL. Expected a valid HTTP or HTTPS protocol URL.${STYLE.reset_all}`);
            return 1;
        }

        // fetch the feed
        // TODO: potential DRY with webget
        let response: Response;

        term.writeln(`${FG.green}Fetching feed...${STYLE.reset_all}`);

        try {
            response = await fetch(url);
        } catch (e) {
            term.writeln(`${PREFABS.error}Failed to fetch feed.${STYLE.reset_all}`);
            term.writeln(`${PREFABS.error}${"message" in e ? e.message : e}${STYLE.reset_all}`);
            console.error(e);

            return 1;
        }

        if (!response.ok) {
            term.writeln(`${PREFABS.error}Request not OK.${STYLE.reset_all}`);

            // get the error message
            const text = await response.text();

            if (text !== "") {
                term.writeln(`${PREFABS.error}${text}${STYLE.reset_all}`);
            }

            return 1;
        }

        // get the text
        const text = await response.text();

        // parse the text
        const doc = parseDocument(text, {xmlMode: true});

        term.write("\n");

        // print the title if it exists
        const feed_title = get_field(doc, DocType.FEED, "title") ?? "Untitled feed";
        term.writeln(`${FG.cyan + STYLE.bold + STYLE.italic}${feed_title}${STYLE.reset_all}`);

        // print the site link if it exists
        const site_link = get_field(doc, DocType.FEED, "link") ?? "";
        term.writeln(`${FG.cyan}${site_link}${STYLE.reset_all}`);

        // print the site description if it exists
        const site_description = get_field(doc, DocType.FEED, "description") ?? "";
        term.writeln(`${site_description}`);

        term.write("\n");
        term.writeln(`${FG.gray}------${STYLE.reset_all}`);
        term.write("\n");

        // get the items
        const items = get_elements(doc, "item");

        if (max_items === undefined) {
            max_items = items.length;
        }

        // print the items
        for (let item_idx = 0; item_idx < max_items; item_idx++) {
            const item = items[item_idx];

            // check if the item exists
            if (!item) {
                // hit the end of the items, break
                break;
            }

            // get each field of the item if they exist

            // title
            const item_title = get_field(item, DocType.ITEM, "title") ?? "Untitled item";

            // link
            const link = get_field(item, DocType.ITEM, "link") ?? "";


            let description = "";
            if (!flags.no_content) {
                description = get_field(item, DocType.ITEM, "description") ?? "";

                // if the description is html, attempt to convert it to plaintext
                if (HTML_TAG_REGEX.test(description)) {
                    term.writeln(`${FG.gray}(interpreting description as HTML)${STYLE.reset_all}`)
                    term.write("\n");

                    // parse the description using custom highlighters
                    description = convert_html_to_text(description,
                        {                            formatters: {
                                "ansi_formatter": (elem, walk, builder, options) => {
                                    builder.openBlock();
                                    builder.addInline(options.opener);
                                    walk(elem.children, builder);
                                    builder.addInline(STYLE.reset_all);
                                    builder.closeBlock();
                                },
                                "img_highlight": (elem, walk, builder, options) => {
                                    const img_fmt = builder.options.formatters["image"];
                                    if (img_fmt) {
                                        builder.addInline(STYLE.bold + FG.magenta);
                                        img_fmt(elem, walk, builder, options);
                                        builder.addInline(STYLE.reset_all);
                                    }
                                },
                                "a_highlight": (elem, walk, builder, options) => {
                                    const a_fmt = builder.options.formatters["anchor"];
                                    if (a_fmt) {
                                        builder.addInline(STYLE.bold + FG.blue);
                                        a_fmt(elem, walk, builder, options);
                                        builder.addInline(STYLE.reset_all);
                                    }
                                }
                            },
                            selectors: [
                                {
                                    selector: "b",
                                    format: "ansi_formatter",
                                    options: {
                                        opener: STYLE.bold
                                    }
                                },
                                {
                                    selector: "strong",
                                    format: "ansi_formatter",
                                    options: {
                                        opener: STYLE.bold
                                    }
                                },
                                {
                                    selector: "i",
                                    format: "ansi_formatter",
                                    options: {
                                        opener: STYLE.italic
                                    }
                                },
                                {
                                    selector: "em",
                                    format: "ansi_formatter",
                                    options: {
                                        opener: STYLE.italic
                                    }
                                },
                                {
                                    selector: "u",
                                    format: "ansi_formatter",
                                    options: {
                                        opener: STYLE.underline
                                    }
                                },
                                {
                                    selector: "img",
                                    format: "img_highlight"
                                },
                                {
                                    selector: "a",
                                    format: "a_highlight"
                                },
                                {
                                    selector: "table",
                                    format: "dataTable"
                                }
                            ]
                        }
                    );
                }

                // trim start and end whitespace
                description = description.trim();
            }

            // pubDate
            const date = get_field(item, DocType.ITEM, "date") ?? "";

            // print the item
            term.writeln(`${FG.green + STYLE.bold + STYLE.underline}${item_title}${STYLE.reset_all}`);
            term.writeln(`${FG.cyan}${link}${STYLE.reset_all}`);
            term.writeln(`${FG.yellow}${date}${STYLE.reset_all}`);
            term.write("\n");

            if (!flags.no_content) {
                term.writeln(`${description}`);
                term.write("\n");
            }

            term.writeln(`${FG.gray}------${STYLE.reset_all}`);
            term.write("\n");
        }

        return 0;
    }
} satisfies Program;