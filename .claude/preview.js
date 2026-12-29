/* Shows a folder at http://localhost:<port>, on this computer only. It isn't part of the website.
   node .claude/preview.js pantrypal/pantrypal 8140 */

const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.resolve(process.argv[2] || "pantrypal/pantrypal");
const port = Number(process.argv[3]) || 8140;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".vtt": "text/vtt; charset=utf-8"
};

/* The file behind an address, or null */
function find(address) {
  try {
    let name = decodeURIComponent(new URL(address, "http://localhost").pathname);
    if (name.endsWith("/")) name += "index.html";
    const file = path.join(root, name);
    return file.startsWith(root + path.sep) && fs.statSync(file).isFile() ? file : null;
  } catch (e) {
    return null;
  }
}

http
  .createServer((request, response) => {
    const found = find(request.url);
    const file = found || find("/404.html"); // the site's own "not found" page, like on GitHub Pages
    if (!file) return response.writeHead(404).end("Not found");

    const { size } = fs.statSync(file);
    const headers = { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "accept-ranges": "bytes", "cache-control": "no-store" };
    const part = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || ""); // films ask for a piece at a time
    if (found && part && Number(part[1]) < size) {
      const start = Number(part[1]), end = part[2] ? Math.min(Number(part[2]), size - 1) : size - 1;
      response.writeHead(206, { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(response);
    }
    response.writeHead(found ? 200 : 404, { ...headers, "content-length": size });
    fs.createReadStream(file).pipe(response);
  })
  .listen(port, "127.0.0.1", () => console.log(`Showing ${path.basename(root)} at http://localhost:${port}`));
