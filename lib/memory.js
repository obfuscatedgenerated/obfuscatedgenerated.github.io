import "./chunk-77J4NURK.js";

// packages/lib/src/memory.ts
var get_memory_usage = () => {
  if (typeof performance === "undefined" || !("memory" in performance)) {
    return {
      used: null,
      limit: null
    };
  }
  const { usedJSHeapSize, jsHeapSizeLimit } = performance.memory;
  return {
    used: usedJSHeapSize,
    limit: jsHeapSizeLimit
  };
};
export {
  get_memory_usage
};
