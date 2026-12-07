// One-off: renders the hero's web of labels. node scripts/hero/render.mjs <folder holding the three package> <out.webp>
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const [three, out] = process.argv.slice(2), here = new URL(".", import.meta.url).pathname;
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-webgl", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 2400, height: 1500 } });
p.on("pageerror", (e) => console.log(String(e)));
await p.route("http://localhost:9/**", (r) => { const u = new URL(r.request().url()).pathname; const f = u.startsWith("/three/") ? three + u.slice(6) : u === "/granola.webp" ? here + "../../public/samples/granola.webp" : here + "ribbon.html"; return r.fulfill({ body: readFileSync(f), contentType: f.endsWith(".js") ? "text/javascript" : f.endsWith(".webp") ? "image/webp" : "text/html" }); });
await p.goto("http://localhost:9/");
await p.waitForFunction(() => document.title === "done", null, { timeout: 60000 });
const d = await p.evaluate(() => document.querySelector("canvas").toDataURL("image/webp", 0.86));
writeFileSync(out, Buffer.from(d.split(",")[1], "base64"));
await b.close();
