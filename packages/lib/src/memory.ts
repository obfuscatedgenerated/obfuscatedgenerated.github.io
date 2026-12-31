// TODO: will this work as expected in isothreads? test and if not, move it to something we ask the kernel for (with maybe an escape hatch to genuinely get the isothread memory usage if we want to do that)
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
