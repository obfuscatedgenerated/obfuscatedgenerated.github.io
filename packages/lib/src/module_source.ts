export type ModuleSourceLoader = (source: string, source_url: string) => Promise<Record<string, unknown>>;

export const default_source_loader: ModuleSourceLoader = async (source, source_url) => {
    const named_source = `${source}\n//# sourceURL=${source_url}`;
    const data_url = `data:text/javascript;base64,${btoa(unescape(encodeURIComponent(named_source)))}`;

    return await import(data_url);
};

let source_loader: ModuleSourceLoader = default_source_loader;

export const set_source_loader = (loader: ModuleSourceLoader) => {
    source_loader = loader;
};

/**
 * Imports a program's module source in its own scope. The source URL names it in stack traces and devtools instead of a long data URL.
 */
export const import_module_source: ModuleSourceLoader = async (source, source_url) => source_loader(source, source_url);
