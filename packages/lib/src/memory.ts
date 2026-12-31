export const get_memory_usage = (): { used: number | null; limit: number | null } => {
    if (typeof performance === "undefined" || !("memory" in performance)) {
        return {
            used: null,
            limit: null,
        };
    }

    const { usedJSHeapSize, jsHeapSizeLimit } = (performance as any).memory;
    return {
        used: usedJSHeapSize,
        limit: jsHeapSizeLimit,
    };
};
