/**
 * Styles markdown for the terminal, including the html that is common in readmes. Plain text is mostly left as it is.
 * The text doesn't have to be trusted, as anything in it that could control the terminal is removed.
 *
 * @param text The markdown.
 * @param width How many columns to fit it into. Code and tables aren't wrapped.
 */
export declare const render_markdown: (text: string, width?: number) => string;
