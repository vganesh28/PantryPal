/* Draws the film's pictures.
   node shoot.js frames 0 216        pictures 0 to 215
   node shoot.js test 0,40,100       only those */
const { chromium } = require("../pictures/node_modules/playwright-core");
const http = require("http"), fs = require("fs"), path = require("path");

const FOLDERS = { "/site/": path.join(__dirname, "../../pantrypal/pantrypal/"), "/assets/": path.join(__dirname, "../../pantrypal/pantrypal/assets/"), "/out/": path.join(__dirname, "../pictures/out/"), "/": __dirname + "/" };
const TYPES = { html: "text/html", css: "text/css", js: "text/javascript", png: "image/png", webp: "image/webp", woff2: "font/woff2", svg: "image/svg+xml" };

(async () => {
  const [dir, a, z] = process.argv.slice(2);
  const list = a.includes(",") ? a.split(",").map(Number) : Array.from({ length: z - a }, (_, i) => +a + i);
  fs.mkdirSync(path.join(__dirname, dir), { recursive: true });

  const server = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
    const at = Object.keys(FOLDERS).find((f) => p.startsWith(f));
    fs.readFile(FOLDERS[at] + p.slice(at.length), (e, d) => {
      if (e) { console.log("missing", p); r.statusCode = 404; return r.end(); }
      r.setHeader("content-type", TYPES[p.split(".").pop()] || "application/octet-stream");
      r.end(d);
    });
  });
  await new Promise((go) => server.listen(0, "127.0.0.1", go));

  const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--no-proxy-server", "--force-color-profile=srgb"] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (e) => console.log("error", e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/film.html`);
  await page.waitForFunction(() => window.ready);
  if (list[0] === 0) fs.writeFileSync(path.join(__dirname, "events.json"), JSON.stringify(await page.evaluate(() => window.EVENTS)));

  const began = Date.now();
  for (const n of list) {
    await page.evaluate((n) => window.seek(n), n);
    await page.screenshot({ path: path.join(__dirname, dir, String(n).padStart(4, "0") + ".jpg"), type: "jpeg", quality: 95 });
  }
  console.log(list.length, "pictures", ((Date.now() - began) / 1000).toFixed(0), "s");
  await browser.close();
  server.close();
  process.exit(0);
})();
