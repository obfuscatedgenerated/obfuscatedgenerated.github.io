/**
 * One version's section of the changelog.
 */
export interface ChangelogEntry {
    version: string;

    /** Empty if the version wasn't given one. */
    name: string;

    /** The rest of the section, as markdown. */
    content: string;
}

/**
 * Splits a changelog into its versions, in the order they are written (newest first). Each one starts with "## <version>: <name>", or just "## <version>".
 */
export const parse_changelog = (changelog: string): ChangelogEntry[] => {
    const sections = changelog.replaceAll("\r\n", "\n").split(/^## /m).slice(1);

    return sections.map((section) => {
        const [heading, ...lines] = section.split("\n");
        const [version, ...name] = heading.split(": ");

        return {
            version: version.trim(),
            name: name.join(": ").trim(),
            content: lines.join("\n").trim(),
        };
    });
};
