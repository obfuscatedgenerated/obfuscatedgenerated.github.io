// a program's metadata can be at the top of its code, as json in a comment wrapped in <ollieos> tags, so it can be read without executing the code
const HEADER_REGEX = /^\s*(?:\/\*|\/\/)\s*<ollieos>([^]*?)<\/ollieos>/i;

/**
 * Reads the metadata header at the top of a program's code. Null if it has none, or it isn't valid.
 */
export const parse_header = (code: string): Record<string, unknown> | null => {
    const match = code.match(HEADER_REGEX);
    if (!match) {
        return null;
    }

    const json = match[1].trim();
    try {
        const parsed = JSON.parse(json);
        if (typeof parsed !== "object" || parsed === null) {
            console.error("Program header JSON is not an object:", parsed);
            return null;
        }

        // TODO: should it check here? or just let it fail in usages (which it hopefully should already do)
        return parsed;
    } catch (e) {
        console.error("Failed to parse program header JSON:", e);
        return null;
    }
};

/**
 * Writes metadata as a header, to go at the top of a program's code.
 */
export const create_header = (metadata: object): string => {
    // json reads \/ as /, and it stops a */ or a closing tag in the metadata from ending the header early
    const json = JSON.stringify(metadata).replaceAll("/", "\\/");
    return `/*<ollieos>${json}</ollieos>*/\n`;
};
