// Fails when a page downloads more JavaScript than agreed, so heavy imports are
// noticed before a release. Run after a build: npm run check:size
// If a page has a good reason to be bigger, raise the limit here on purpose.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";

/** Compressed KB of JavaScript per page, about 10% above the sizes of Dec 2026. */
const LIMITS = [
  { prefix: "dashboard", kb: 405 },
  { prefix: "coach", kb: 355 },
  { prefix: "", kb: 260 },
];

const appDir = join(process.cwd(), ".next", "server", "app");
if (!existsSync(appDir)) {
  console.error("No build found. Run `npm run build` first.");
  process.exit(1);
}

const sizes = new Map();
const sizeOf = (url) => {
  if (!sizes.has(url)) {
    const file = readFileSync(join(process.cwd(), ".next", url.replace("/_next/", "")));
    const packed = brotliCompressSync(file, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } });
    sizes.set(url, packed.length / 1024);
  }
  return sizes.get(url);
};

const pages = readdirSync(appDir, { recursive: true })
  .filter((file) => file.endsWith(".html"))
  .map((file) => {
    const html = readFileSync(join(appDir, file), "utf8");
    const scripts = new Set(html.match(/\/_next\/static\/[^"\\ ?]+\.js/g) ?? []);
    const name = relative(appDir, join(appDir, file)).replaceAll("\\", "/").replace(/\.html$/, "");
    const limit = LIMITS.find(({ prefix }) => name.startsWith(prefix)).kb;
    return { name, limit, kb: [...scripts].reduce((sum, url) => sum + sizeOf(url), 0) };
  })
  .sort((a, b) => b.kb - a.kb);

if (!pages.some((page) => page.kb > 0)) {
  console.error("No page scripts found, so the sizes could not be checked.");
  process.exit(1);
}

const tooBig = pages.filter((page) => page.kb > page.limit);
for (const { name, kb, limit } of tooBig.length ? tooBig : pages.slice(0, 5)) {
  console.log(`${kb.toFixed(0).padStart(5)} KB of ${limit} KB  /${name}`);
}
if (tooBig.length) {
  console.error(`\n${tooBig.length} page(s) over the limit. Load the new code on demand (see src/components/lazy-dialog.tsx) or raise the limit.`);
  process.exit(1);
}
console.log(`All ${pages.length} pages are within their limits.`);
