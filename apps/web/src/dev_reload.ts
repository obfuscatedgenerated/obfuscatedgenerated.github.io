/**
 * Listens for the dev server (bin/build.mjs) rebuilding. Only included in dev builds.
 * Changed programs are replaced while the os runs, as their code is read from /bin each time one starts. Anything else needs a reload, which is left to you so it doesn't lose what is running.
 * @param update_programs Puts the new code of programs into /bin.
 * @returns A function that stops listening.
 */
export const listen_for_changes = (update_programs: () => Promise<void>): (() => void) => {
    const changes = new EventSource("/dev_changes");

    // one update at a time, as they write the same files
    let updating = Promise.resolve();

    changes.addEventListener("message", ({data}) => {
        if (data === "page") {
            console.warn("[dev] The OS changed. Reload to apply it.");
            return;
        }

        updating = updating.then(update_programs).then(
            () => console.log("[dev] Programs updated. Changes apply the next time each one is run."),
            (e) => console.error("[dev] Failed to update programs:", e),
        );
    });

    return () => changes.close();
};
