// a small static file server for development and the tests. run directly, it serves the built site from dist: node bin/serve.mjs [port]
import {readFile} from "node:fs/promises";
import {createServer} from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";

const MIME_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".ico": "image/x-icon",
    ".jpg": "image/jpeg",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".map": "application/json; charset=utf-8",
    ".mp3": "audio/mpeg",
    ".png": "image/png",
    ".svg": "image/svg+xml; charset=utf-8",
    ".ttf": "font/ttf",
    ".txt": "text/plain; charset=utf-8",
    ".woff": "font/woff",
};

/**
 * Reads a file inside a directory, or gives null if it doesn't exist or is outside of it.
 */
export const read_file_in = async (dir, file_path) => {
    const full_path = path.resolve(dir, file_path);
    if (!full_path.startsWith(dir + path.sep)) {
        return null;
    }

    try {
        return await readFile(full_path);
    } catch (e) {
        if (["ENOENT", "ENOTDIR", "EISDIR"].includes(e.code)) {
            return null;
        }

        throw e;
    }
};

/**
 * Serves a site on this device only.
 * @param get_file Gets a file by its path in the site (e.g. public/logo.png), or null if there isn't one.
 * @param on_request Can answer a request itself, by returning true.
 */
export const serve = (port, get_file, on_request = () => false) => {
    const server = createServer(async (request, response) => {
        if (on_request(request, response)) {
            return;
        }

        try {
            let file_path = decodeURIComponent(new URL(request.url, "http://localhost").pathname).slice(1);

            // e.g. /recover_fs has to become /recover_fs/, or relative links on the page would break
            if (file_path !== "" && !file_path.endsWith("/") && await get_file(`${file_path}/index.html`)) {
                response.writeHead(302, {location: `/${file_path}/`}).end();
                return;
            }

            if (file_path === "" || file_path.endsWith("/")) {
                file_path += "index.html";
            }

            const contents = await get_file(file_path);
            if (contents === null) {
                response.writeHead(404, {"content-type": MIME_TYPES[".html"]}).end(await get_file("404.html"));
                return;
            }

            response.writeHead(200, {
                "content-type": MIME_TYPES[path.extname(file_path)] ?? "application/octet-stream",
                "cache-control": "no-store",
            }).end(contents);
        } catch (e) {
            console.error(`Failed to serve ${request.url}:`, e);
            response.writeHead(500).end();
        }
    });

    server.listen(port, "127.0.0.1");
    return server;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const dist_dir = path.resolve(import.meta.dirname, "../dist");
    serve(Number(process.argv[2] ?? 3006), (file_path) => read_file_in(dist_dir, file_path));
}
