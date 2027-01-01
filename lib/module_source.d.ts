export type ModuleSourceLoader = (source: string, source_url: string) => Promise<Record<string, unknown>>;
export declare const default_source_loader: ModuleSourceLoader;
export declare const set_source_loader: (loader: ModuleSourceLoader) => void;
/**
 * Imports a program's module source in its own scope. The source URL names it in stack traces and devtools instead of a long data URL.
 */
export declare const import_module_source: ModuleSourceLoader;
