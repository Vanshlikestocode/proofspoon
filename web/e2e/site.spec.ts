import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { PDFDocument, StandardFonts } from "pdf-lib";

const audit = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const pdf = async (text: string[]) => { const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), p = d.addPage([425, 270]); text.forEach((t, i) => p.drawText(t, { x: 20, y: 240 - i * 14, size: 8, font: f })); return Buffer.from(await d.save()); };
const give = (page: Page, buffer: Buffer, name = "label.pdf") => page.locator("input[type=file]").first().setInputFiles({ name, mimeType: "application/pdf", buffer });
const verdict = (page: Page) => page.locator("#verdict");

let errors: string[], outside: string[];
test.beforeEach(async ({ page, baseURL }) => {
  errors = []; outside = [];
  await page.emulateMedia({ reducedMotion: "reduce" });
  page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("request", (r) => { const u = new URL(r.url()); if ((u.protocol.startsWith("http") && u.origin !== new URL(baseURL!).origin) || !["GET", "HEAD"].includes(r.method())) outside.push(`${r.method()} ${r.url()}`); });
});
test.afterEach(() => { expect(errors).toEqual([]); expect(outside, "nothing may leave the browser").toEqual([]); });

for (const path of ["/", "/rules", "/miss-rates", "/nope"]) test(`${path} is accessible and fits`, async ({ page }) => {
  await page.goto(path, { waitUntil: "networkidle" });
  await expect(page.locator("h1")).toHaveCount(1);
  await fits(page); await audit(page);
});

for (const [name, say] of [["Pecan honey", /8 problems found/], ["Beetroot dip", /problems found/], ["Oatcakes", /^Couldn't check/]] as const) test(`${name} sample`, async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: new RegExp(`^${name}`) }).click();
  await expect(verdict(page)).toHaveText(say, { timeout: 30_000 });
  await expect(verdict(page)).toBeFocused();
  await expect(page.getByText("A competent person must still review this label.", { exact: true })).toBeVisible();
  await expect(page.getByText(/stay legally responsible/).first()).toBeVisible();
  await fits(page); await audit(page);
});

test("findings open, link to a rule and mark the artwork", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Pecan honey/ }).click();
  await page.getByRole("button", { name: /^Finding 2/ }).click({ timeout: 30_000 });
  const row = page.locator("#finding-1");
  await expect(row.getByRole("button")).toHaveAttribute("aria-expanded", "true");
  await expect(row.getByRole("link")).toHaveAttribute("href", /^https:\/\/www\.gov\.uk/);
  await page.waitForTimeout(500); // let the fade end before contrast is measured
  await audit(page);
});

test("the whole thing works by keyboard", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the checker" }).first()).toBeFocused();
  const honey = page.getByRole("button", { name: /^Pecan honey/ });
  for (let i = 0; i < 16 && !(await honey.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(honey).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(verdict(page)).toBeFocused({ timeout: 30_000 });
  const first = page.locator("#finding-0 button");
  for (let i = 0; i < 20 && !(await first.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(first).toHaveAttribute("aria-expanded", "true");
});

test("pack details re-check the label", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Oatcakes/ }).click();
  await expect(verdict(page)).toBeVisible({ timeout: 30_000 });
  await page.getByLabel("Ingredients shown in pictures").fill("walnuts");
  await expect(page.locator("#verdict")).toHaveText(/problem/);
});

test("report downloads, with the warning and no scripts", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Pecan honey/ }).click();
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download report" }).click({ timeout: 30_000 })]);
  const html = readFileSync((await d.path())!, "utf8");
  expect(html).toContain("A competent person must still review"); expect(html).toContain("data:image/jpeg"); expect(html).not.toContain("<script");
  expect(html).toContain("legally responsible");
});

test("an unsafe file name is escaped in the report", async ({ page }) => {
  await page.goto("/");
  await give(page, await pdf(["Oat biscuits", "Ingredients: oats, butter, sugar", "Best before end May 2027", "200 g"]), "<img src=x onerror=alert(1)>.pdf");
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download report" }).click({ timeout: 30_000 })]);
  expect(readFileSync((await d.path())!, "utf8")).not.toContain("<img src=x");
});

const bad: [string, () => Promise<Buffer> | Buffer][] = [
  ["empty", () => Buffer.alloc(0)], ["not a PDF", () => Buffer.from("hello, I am not a PDF")], ["random bytes", () => Buffer.from(Array.from({ length: 5000 }, (_, i) => (i * 7919) % 256))],
  ["header only", () => Buffer.from("%PDF-1.7\n%%EOF")], ["cut short", async () => (await pdf(["Ingredients: milk"])).subarray(0, 400)],
  ["too many pages", async () => { const d = await PDFDocument.create(); for (let i = 0; i < 60; i++) d.addPage(); return Buffer.from(await d.save()); }],
  ["huge page", async () => { const d = await PDFDocument.create(); d.addPage([14000, 14000]); return Buffer.from(await d.save()); }],
];
for (const [name, make] of bad) test(`bad file: ${name}`, async ({ page }) => {
  await page.goto("/");
  await give(page, await make());
  await expect(page.getByRole("alert").filter({ hasText: "Couldn" }).or(verdict(page).filter({ hasText: /Couldn't check|problem/ }))).toBeVisible({ timeout: 80_000 });
  await expect(page.getByText(/^Nothing found by/)).toHaveCount(0);
  // It recovers.
  if (await verdict(page).count()) await page.getByRole("button", { name: "Check another" }).click();
  await page.getByRole("button", { name: /^Pecan honey/ }).click();
  await expect(verdict(page)).toHaveText(/8 problems/, { timeout: 30_000 });
});

test("a flat image is read by OCR and never cleared", async ({ page }) => {
  await page.goto("/");
  const png = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 1600; c.height = 900; const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, 1600, 900); x.fillStyle = "#000"; x.font = "44px Arial"; ["Oat biscuits", "Ingredients: wheat flour, butter (milk), sugar, salt.", "Best before end: May 2027", "200g"].forEach((t, i) => x.fillText(t, 60, 120 + i * 90)); return c.toDataURL("image/png"); });
  const d = await PDFDocument.create(), p = d.addPage([425, 240]);
  p.drawImage(await d.embedPng(png), { x: 0, y: 0, width: 425, height: 240 });
  await give(page, Buffer.from(await d.save()));
  await expect(verdict(page)).toHaveText(/couldn't check/i, { timeout: 80_000 });
  await expect(page.getByRole("heading", { name: "Couldn’t check" })).toBeVisible();
});

test("no wording ever clears a label", async ({ page }) => {
  for (const path of ["/", "/rules", "/miss-rates"]) { await page.goto(path); expect(await page.locator("body").innerText()).not.toMatch(/\b(is|are|fully) (compliant|safe)\b|\bpassed\b|all[- ]clear|approved/i); }
});

test("with motion on, the jar runs the check, stops and starts again", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?shots");
  await page.waitForFunction(() => "jar" in window);
  await fits(page);
  await page.getByRole("button", { name: "Show me one" }).click();
  await expect(page.getByRole("button", { name: "Show another (3)" })).toBeVisible();
  await page.locator("#check").getByRole("button", { name: /^Oatcakes/ }).click();
  await page.getByRole("button", { name: "Stop" }).click();
  await page.getByRole("button", { name: "Check this jar" }).click();
  await expect(verdict(page)).toHaveText(/8 problems found/, { timeout: 30_000 });
  await page.getByRole("button", { name: "Next finding" }).click();
  await expect(page.locator("#finding-0 button")).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "See it on a jar" }).click();
  await page.getByRole("button", { name: "Back to the findings" }).click();
  await expect(verdict(page)).toBeVisible();
});

test("without WebGL the checker still works", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith("webgl") ? null : get.call(this, kind as "2d", ...(rest as [])); } as typeof get; });
  await page.goto("/");
  await page.getByRole("button", { name: "Check this jar" }).click();
  await expect(verdict(page)).toHaveText(/8 problems found/, { timeout: 30_000 });
  errors = errors.filter((e) => !/WebGL/.test(e)); // three.js reports it; that's expected here
});
