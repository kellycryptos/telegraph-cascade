#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Changed in the community continuation, December 2026. See CHANGES.md.
// Headless Chrome: every route at phone, tablet, laptop and desktop sizes in both themes under the production CSP,
// with accessibility checks and the core journeys (select, scenario, replay, layout, search, detonate, footprint).
import { readAnswer, combine, nextQuestions } from "../api/_lib/situation.js";
import { loadCascades } from "../api/_lib/detonate.js";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import { start, HEADERS } from "./serve.mjs";

const srv = await start(0);
const base = process.env.CASCADE_BASE || `http://127.0.0.1:${srv.address().port}`;
// The first live feed reads large public lists and holds this process up, so do it before any page is timed.
if (!process.env.CASCADE_BASE) await fetch(`${base}/api/live-feed`).then((r) => r.text()).catch(() => {});
const chromeBin = ["/usr/bin/google-chrome", process.env.CHROME_PATH].find((p) => p && fs.existsSync(p));
const browser = await chromium.launch({ executablePath: chromeBin });
// What the server returns for a situation, made by the real code from fixed answers, so no miner is asked here.
function situationReply({ text, answers, domain }) {
  const row = (kind, what, who = []) => ({ kind, what, who, behind: "something further back", if_lost: "work stops for the day" });
  const read = readAnswer({ answer: JSON.stringify({ needs: [row("payments", "card payments", ["National Australia Bank"]), row("power", "lights and a sewing machine")], serves: [row("customers", "couples with a date set")] }) });
  const heard = [{ miner: "First", read }, { miner: "Second", read: { ...read, needs: read.needs.slice(1) } }];
  const states = answers.map((a) => a.a);
  const lines = combine(heard, loadCascades());
  const dns = domain
    ? {
        domain,
        recordType: "NS",
        status: "checked",
        checkedAt: "2026-12-28",
        resolver: "dns.google",
        providers: ["Akamai"],
        hosts: ["a1-20.akam.net"],
        note: "Checked live in public DNS via SkyClaim DNS (#6769). A shared provider is exposure to check, not evidence of a common attack.",
      }
    : null;
  const dnsRoutes = domain
    ? [{ incidentId: "au-woolworths-dc", origin: "Woolworths Group", via: "org:woolworths group", viaName: "Woolworths Group", route: "shared provider", provider: "Akamai", status: "observed", checkedAt: "2026-12-28", mapDate: "2026-12-28", depth: 2, statement: `Public DNS (NS) on ${domain} via SkyClaim DNS (#6769) and Woolworths Group (origin) both use Akamai. A shared provider is exposure, not evidence of a common attack.` }]
    : [];
  return { ok: true, about: text, domain: domain || null, answers, states, ...lines, agreed: 2, heard: heard.map((h) => ({ miner: h.miner, usable: true })), ask: nextQuestions(heard, states, answers), grid: null, gridRoutes: [], dns, dnsRoutes, calls: [], note: "" };
}
const routes = ["/live", "/affected", "/money", "/providers", "/detonate", "/replay", "/footprint", "/calibration", "/developers"];
const viewports = [
  [360, 640, true],
  [834, 1112, true],
  [1280, 800, false],
  [1920, 1080, false],
];
const axe = fs.readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const nodes = (page) => page.locator(".stage .node").count();
const settle = (page) => page.waitForFunction(() => document.querySelectorAll(".stage .node").length > 3, null, { timeout: 20000 });

// A recorded live run played back to the page, so no miner is called. The screen must end on the result.
const saved = JSON.parse(fs.readFileSync("public/data/cascades/au-woolworths-dc.json", "utf8"));
// Possible exposure more than one link out is hidden until it is asked for, as are the providers.
const drawn = saved.nodes.filter((n) => n.kind !== "provider" && !(n.standing === "possible" && (n.linkSteps ?? 1) > 1)).length;
const sse = (type, data) => `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
const recording = [
  sse("hello", { transport: "direct-endpoint" }),
  ...saved.nodes.slice(0, 6).map((node) => sse("node", { node })),
  ...saved.links.slice(0, 4).map((link) => sse("link", { link })),
  sse("result", { graph: { ...saved, version: "feedfacecafe" }, change: { addedNodes: [], statusChanges: [], newFindings: [] } }),
].join("");
async function liveRun(page) {
  await page.route(/\/api\/cascade\?.*live=1/, (route) => route.fulfill({ status: 200, contentType: "text/event-stream", body: recording }));
  await page.goto(`${base}/providers?id=au-woolworths-dc`, { waitUntil: "domcontentloaded" });
  await settle(page);
  await page.getByRole("button", { name: "Investigate now" }).click();
  await page.waitForTimeout(1500);
  assert.match(await page.locator(".panel.right").innerText(), /feedfacecafe/i, "the result is still on screen after the run");
  assert.equal(await nodes(page), drawn, "every node of the result is drawn");
  assert.equal(await page.locator(".stage .node.label-off").count(), 0, "every node is named");
  await page.unroute(/\/api\/cascade\?.*live=1/);
}
// The providers step explains the forecasts for this hack and compares the providers, and leads on to all the scores.
async function insight(page) {
  await page.goto(`${base}/providers?id=au-woolworths-dc`, { waitUntil: "domcontentloaded" });
  await settle(page);
  const panel = page.locator(".panel.right");
  await page.waitForFunction(() => document.querySelectorAll(".chances.two .chance").length === 8, null, { timeout: 20000 });
  assert.match(await panel.innerText(), /Track record: of \d+ past forecasts, \d+ leaned the right way/, "the forecast says how earlier ones did");
  assert.match(await panel.innerText(), /Do the providers agree\?/);
  assert.ok((await page.locator(".compare").count()) >= 3, "quotes, news and prices are compared");
  await page.getByText("Compare them side by side").click();
  assert.ok((await page.locator(".side-table .trow").count()) > 4, "every provider is in the table");
  const wide = await page.evaluate(() => [...document.querySelectorAll(".next-block, .compare, .side-table")].filter((x) => x.scrollWidth > x.clientWidth + 1).length);
  assert.equal(wide, 0, "nothing runs out of its box");
  await page.getByRole("link", { name: "See how every forecast has done" }).click();
  await page.waitForFunction(() => location.pathname === "/calibration");
  assert.match(await page.locator(".for-hack").innerText(), /For Woolworths Group/, "the scores open with the hack you came from");
  await page.goto(`${base}/providers?id=au-yotpo-retail`, { waitUntil: "domcontentloaded" });
  await settle(page);
  assert.match(await panel.innerText(), /made no forecast for this hack/, "a hack with no forecast says so");
}
// The one button at the foot of the panel leads through all five steps, and each step says where you are.
async function walk(page) {
  // A /live link that names a hack opens that hack.
  await page.goto(`${base}/live?id=au-yotpo-retail`, { waitUntil: "domcontentloaded" });
  await settle(page);
  assert.match(page.url(), /\/affected\?id=au-yotpo-retail$/);
  assert.match(await page.locator(".panel.right h1").innerText(), /Yotpo/);
  await page.goto(`${base}/affected?id=au-woolworths-dc`, { waitUntil: "domcontentloaded" });
  await settle(page);
  assert.match(await page.locator(".panel.right .map-age").innerText(), /^Map updated \d/);
  // Yahoo's daily closes are public data: named, but not counted as a provider.
  await page.goto(`${base}/providers?id=au-woolworths-dc`, { waitUntil: "domcontentloaded" });
  await settle(page);
  const rows = await page.locator(".company.provider").allInnerTexts();
  assert.ok(rows.length > 3 && !rows.some((t) => /yahoo/i.test(t)), "public data is not a provider row");
  assert.match(await page.locator(".public-data").innerText(), /not from a provider: Yahoo Finance daily closes/);
  await page.locator("#rail .rail-steps a").first().click();
  await page.waitForFunction(() => location.pathname === "/live" && !location.search);
  assert.equal(await page.locator(".case .case-age").count(), await page.locator("a.case").count(), "every map in the list says when it was updated");
  for (const [i, path] of ["/affected", "/money", "/providers", "/detonate", "/live"].entries()) {
    await page.locator(".next").click();
    await page.waitForFunction((p) => location.pathname === p, path);
    await page.waitForSelector(`.step-dots[aria-label="Step ${((i + 1) % 5) + 1} of 5"]`);
    assert.equal(await page.locator("#rail .rail-steps [aria-current]").getAttribute("href").then((h) => h.split("?")[0]), path);
    assert.ok((await page.locator(".scroll h1:visible").first().innerText()).length > 10, `${path} has a headline`);
    // The list names no hack in its address; every other step keeps the chosen one.
    if (path === "/live") assert.equal(new URL(page.url()).search, "");
    else assert.match(page.url(), /au-woolworths-dc/, "the chosen incident is kept");
  }
}
// Pairs of node names that cover each other.
const clashes = (page) =>
  page.evaluate(() => {
    const boxes = [...document.querySelectorAll(".stage .node .label")].map((e) => e.getBoundingClientRect());
    return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4)).length;
  });

try {
  for (const theme of ["dark", "light"]) {
    for (const [w, h, mobile] of viewports) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, isMobile: mobile, hasTouch: mobile });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
      page.on("console", (m) => m.type() === "error" && !/net::ERR|Failed to load resource/.test(m.text()) && errors.push(`console: ${m.text()}`));
      for (const rt of routes) {
        const resp = await page.goto(base + rt, { waitUntil: "domcontentloaded" });
        if (!process.env.CASCADE_BASE) assert.equal(resp.headers()["content-security-policy"], HEADERS["Content-Security-Policy"]);
        await page.waitForSelector(".scroll h1", { timeout: 25000 });
        if (!["/calibration", "/developers"].includes(rt)) await settle(page);
        const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, theme: document.documentElement.dataset.theme }));
        assert.ok(dims.sw <= dims.iw, `horizontal overflow on ${rt} at ${w}x${h}`);
        assert.equal(dims.theme, theme, "theme applied before first paint");
        // The credit is on screen on every page, not covered by anything, and leads to the README credits.
        const credit = await page.evaluate(() => {
          const a = document.querySelector(".credit a");
          const r = a.getBoundingClientRect();
          return {
            text: a.textContent,
            href: a.href,
            seen: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("a") === a,
          };
        });
        assert.equal(credit.text, "Created by Asuran (zkasuran). Continued by the community.");
        assert.match(credit.href, /github\.com\/ace-coderr\/telegraph-cascade#who-built-what$/);
        assert.ok(credit.seen, `credit not visible on ${rt} at ${w}x${h}`);
        if ([360, 1280].includes(w) && !process.env.CASCADE_BASE) {
          await page.evaluate(axe);
          const issues = await page.evaluate(async () =>
            (await window.axe.run(document)).violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target.join(" "))]),
          );
          assert.deepEqual(issues, [], `${rt} ${theme}: ${JSON.stringify(issues)}`);
        }
      }

      if (w === 1280 && theme === "dark") {
        await walk(page);
        await page.goto(`${base}/affected?id=au-woolworths-dc`, { waitUntil: "domcontentloaded" });
        await settle(page);
        const all = await nodes(page);
        assert.ok(all >= 15, `cascade has ${all} nodes`);
        // Select a node: the inspector shows its evidence chain and the map keeps it on screen.
        await page.locator('.node[data-id="org:inghams"]').click();
        await page.waitForSelector(".insp-head h1");
        assert.equal(await page.locator(".insp-head h1").innerText(), "Inghams");
        assert.match(await page.locator(".inspector").innerText(), /how it connects to the origin/i);
        assert.ok(await page.locator('.node[data-id="org:inghams"].selected').count());
        assert.match(page.url(), /node=org%3Ainghams|node=org:inghams/);
        await page.keyboard.press("Escape");
        await page.waitForSelector(".brief .companies");
        // Scenarios change which unconfirmed consequences count, never the confirmed facts.
        await page.locator("#rail").getByRole("link", { name: "Simulate" }).click();
        // The menu stays as it was left, wherever the pointer goes, and after a reload.
        const rail = page.locator("#rail");
        const railWidth = () => rail.evaluate((e) => e.offsetWidth);
        await page.waitForTimeout(400);
        const start = await railWidth();
        await rail.hover();
        await page.waitForTimeout(400);
        assert.equal(await railWidth(), start, "hovering does not open the menu");
        await page.locator("#rail-pin").click();
        await page.mouse.move(1100, 300);
        await page.waitForTimeout(500);
        assert.notEqual(await railWidth(), start, "the button changes the menu, and it stays that way");
        assert.equal(await page.locator("#rail-pin").getAttribute("aria-expanded"), String(start < 100));
        assert.equal(await page.evaluate(() => localStorage.getItem("cascade-menu")), start < 100 ? "open" : "closed");
        await page.locator("#rail-pin").click();
        await page.waitForTimeout(800);
        const confirmed = ["org:inghams", "org:endeavour group"].map((id) => `.stage .node.dim[data-id="${id}"]`).join(", ");
        await page.getByRole("button", { name: "Best case" }).click();
        assert.equal(await page.locator(confirmed).count(), 0, "a confirmed company is never dimmed");
        const best = await page.locator(".stage .node.dim").count();
        await page.getByRole("button", { name: "Worst case" }).click();
        const worst = await page.locator(".stage .node.dim").count();
        assert.ok(best > worst, `best case dims more (${best}) than worst (${worst})`);
        assert.equal(await page.locator(confirmed).count(), 0, "a confirmed company is never dimmed");
        // Order depth filter: H1 dims deeper consequences; All restores.
        // Possible exposure reaches further than one link, so it is shown first to give the filter something to dim.
        await page.getByText("Map options").click();
        const exposure = page.getByRole("button", { name: /^Show possible exposure/ });
        if ((await exposure.getAttribute("aria-pressed")) !== "true") await exposure.click();
        await page.getByRole("button", { name: "H1 hops only" }).click();
        const ord1Dim = await page.locator(".stage .node.dim").count();
        assert.ok(ord1Dim > worst, `1st-order filter dims deeper nodes (${ord1Dim} > ${worst})`);
        assert.ok(await page.locator(".depth-btn span").first().isVisible(), "the depth buttons show their words");
        await page.getByRole("button", { name: "All hops" }).click();
        assert.equal(await page.locator(".stage .node.dim").count(), worst, "All restores depth view");
        // The map boxes close on a press outside, and with Escape.
        const open = page.locator("#map-ui details[open]");
        assert.equal(await open.count(), 1, "Map options stays open while it is used");
        await page.getByText("What the marks mean").click();
        assert.equal(await open.count(), 1, "opening one box closes the other");
        await page.locator(".scroll h1:visible").first().click();
        assert.equal(await open.count(), 0, "a press outside closes the box");
        await page.getByText("What the marks mean").click();
        await page.keyboard.press("Escape");
        assert.equal(await open.count(), 0, "Escape closes the box");
        // Every menu item can be reached on a short window.
        await page.setViewportSize({ width: 1280, height: 500 });
        for (const item of await page.locator("#rail .rail-item:visible").all()) {
          await item.scrollIntoViewIfNeeded();
          const b = await item.boundingBox();
          assert.ok(b.y >= 0 && b.y + b.height <= 500, "a menu item is off the screen");
        }
        await page.setViewportSize({ width: 1280, height: 800 });
        // Zoomed right out, the whole world fits beside the panel.
        for (let i = 0; i < 10; i++) {
          await page.getByRole("button", { name: "Zoom out" }).click();
          await page.waitForTimeout(300);
        }
        const seen = await page.evaluate(() => {
          const m = document.querySelector(".stage .relief").getScreenCTM();
          return { left: m.e - 2272 * m.a, right: m.e + 3872 * m.a, side: document.querySelector("#sheet").getBoundingClientRect().right };
        });
        assert.ok(seen.left >= seen.side && seen.right <= 1280, `the world runs from ${seen.left} to ${seen.right}`);
        // Close up again, the note says who is overseas, and pressing it brings them into view.
        await page.getByRole("button", { name: "Show the whole cascade" }).click();
        await page.waitForTimeout(900);
        assert.equal(await page.locator(".beyond").isVisible(), false);
        for (const [id, side] of [["org:relex solutions", -1], ["org:google cloud", 1]]) {
          const [there, home] = await page.evaluate((id) => [id, "org:woolworths"].map((x) => (document.querySelector(`.node[data-id="${x}"]`) || document.querySelector(".node.origin")).getBoundingClientRect().x), id);
          assert.ok((there - home) * side > 100, `${id} is not drawn overseas`);
        }
        await page.waitForFunction(() => [...document.querySelectorAll(".relief image")].every((e) => e.ready));
        await page.getByRole("button", { name: "Show the whole cascade" }).click();
        await page.waitForTimeout(800);
        await page.getByText("Map options").click();
        // Layout morph and back.
        await page.getByRole("button", { name: "Rings", exact: true }).click();
        await page.waitForFunction(() => document.querySelector(".stage").dataset.layout === "rings");
        await page.getByRole("button", { name: "Map", exact: true }).click();
        await page.waitForFunction(() => document.querySelector(".stage").dataset.layout === "geo");
        // Search palette.
        await page.keyboard.press("Control+k");
        // An example fills the box; its first answer opens the page that holds it.
        await page.locator(".pal-item", { hasText: "cost?" }).click();
        assert.match(await page.locator("#palette input").inputValue(), /cost\?$/);
        assert.match(await page.locator(".pal-item").first().innerText(), /has cost so far/);
        // A company in a hack that is not open is found as well.
        await page.locator("#palette input").fill("kmart");
        await page.locator(".pal-item", { hasText: "Yotpo incident" }).first().waitFor();
        await page.locator("#palette input").fill("zzyzx");
        await page.locator(".pal-none").waitFor();
        await page.locator("#palette input").fill("Coles");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".insp-head h1");
        assert.equal(await page.locator(".insp-head h1").innerText(), "Coles");
        await page.keyboard.press("Escape");
        // Replay: an early date shows fewer nodes.
        await page.goto(`${base}/replay?id=au-woolworths-dc`, { waitUntil: "domcontentloaded" });
        await settle(page);
        await page.locator("#timeline input[type=range]").fill("3");
        await page.waitForTimeout(600);
        assert.ok((await nodes(page)) < all, "replay hides later consequences");
        assert.doesNotMatch(await page.locator(".panel.right").innerText(), /\$180M|Inghams reported/);
        // Nothing from after the chosen day: no current status, no list of later incidents.
        assert.equal(await page.locator(".scroll .case:visible, .scroll .status:visible").count(), 0, "replay shows today's status or a later incident");
        // Detonate: a longer, worse disruption reaches more organisations.
        await page.goto(`${base}/detonate`, { waitUntil: "domcontentloaded" });
        await page.locator(".panel.left select").selectOption("org:telstra");
        await page.getByRole("button", { name: "24 hours" }).click();
        await page.getByRole("button", { name: "Best", exact: true }).click();
        await page.getByRole("button", { name: "Run simulation" }).click();
        await page.waitForFunction(() => /24 hours · Best case/.test(document.querySelector(".brief.sim .sim-setup")?.textContent || ""), null, { timeout: 30000 });
        const short = Number(await page.locator(".brief.sim .stat .value").first().innerText());
        await page.getByRole("button", { name: "30 days" }).click();
        await page.getByRole("button", { name: "Worst", exact: true }).click();
        await page.waitForFunction(() => /30 days · Worst case/.test(document.querySelector(".brief.sim .sim-setup")?.textContent || ""), null, { timeout: 30000 });
        const long = Number(await page.locator(".brief.sim .stat .value").first().innerText());
        assert.ok(long > short, `30 days worst (${long}) exposes more than 24 hours best (${short})`);
        assert.ok(await page.locator(".sim-banner:not([hidden])").count());
        await page.getByRole("button", { name: /Back to the .* map/ }).click();
        assert.equal(await page.locator(".sim-banner:not([hidden])").count(), 0, "the real map comes back without the simulation label");
        // Footprint: a named supplier traces a route through a cascade.
        await page.goto(`${base}/footprint`, { waitUntil: "domcontentloaded" });
        // Your own situation: plain words in, follow-up answered, and suggestions kept apart from what is on record.
        const sent = [];
        await page.route("**/api/situation", async (route) => {
          sent.push(route.request().postDataJSON());
          await route.fulfill({ json: situationReply(sent.at(-1)) });
        });
        await page.getByLabel("What you do").fill("I repair wedding dresses from home");
        await page.getByLabel("Your website domain (optional)").fill("dresses.example.com.au");
        await page.getByRole("button", { name: "Show what I depend on" }).click();
        await page.waitForSelector(".brief.about", { timeout: 20000 });
        await page.waitForFunction(() => {
          const top = document.querySelector(".brief.about h2").getBoundingClientRect().top;
          return top >= 0 && top < innerHeight * 0.8;
        }, null, { timeout: 5000 });
        assert.equal(sent[0].domain, "dresses.example.com.au");
        assert.match(await page.locator(".panel.right").innerText(), /I repair wedding dresses from home/);
        assert.match(await page.locator(".panel.right").innerText(), /Public DNS check/);
        assert.match(await page.locator(".panel.right").innerText(), /dresses\.example\.com\.au/);
        assert.match(await page.locator(".panel.right").innerText(), /with no source/);
        await page.getByRole("button", { name: "VIC", exact: true }).last().click();
        await page.getByRole("button", { name: "Update with my answers" }).click();
        await page.waitForFunction(() => !document.querySelector(".brief.about .chip.toggle"), null, { timeout: 20000 });
        assert.deepEqual(sent[1].answers, [{ q: "Which state or territory are you in?", a: "VIC" }]);
        await page.locator(".brief.about .route.action", { hasText: "National Australia Bank" }).first().click();
        await page.locator('.stage .node[data-id="you"]').waitFor({ state: "attached", timeout: 20000 });
        assert.match(await page.locator('.stage .node[data-id="you"]').getAttribute("aria-label"), /Possible exposure/);
        await page.goto(`${base}/footprint`, { waitUntil: "domcontentloaded" });
        await page.locator("details.known summary").click();
        await page.locator('input[aria-label="Suppliers and providers"]').fill("Inghams");
        await page.locator('input[aria-label="Suppliers and providers"]').dispatchEvent("change");
        await page.getByRole("button", { name: "Find my exposure" }).click();
        await page.waitForSelector(".route", { timeout: 45000 });
        assert.match(await page.locator(".panel.right").innerText(), /Inghams, which you named as a supplier/);
        // Reduced motion: no running animations on the stage.
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(`${base}/live`, { waitUntil: "domcontentloaded" });
        await settle(page);
        await page.waitForTimeout(300);
        const running = await page.evaluate(() => document.querySelector(".stage").getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a.effect?.getTiming().iterations === Infinity).length);
        assert.equal(running, 0, "no looping motion with reduced motion");
        // Theme persists.
        await page.click("#theme-toggle");
        await page.reload({ waitUntil: "domcontentloaded" });
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");
        await insight(page);
        await liveRun(page);
        assert.equal(await clashes(page), 0, "names do not cover each other");
      }
      if (w === 360 && theme === "light") {
        await page.goto(`${base}/live`, { waitUntil: "domcontentloaded" });
        await settle(page);
        // The sheet sits below the map; the list leads into the steps.
        const sheet = await page.locator("#sheet").boundingBox();
        assert.ok(sheet.y > h * 0.5, "the map keeps most of the screen");
        // Touching an icon in the bar shows its name above it, inside the screen.
        for (const [name, text] of [["Current hacks", "Current hacks"], ["Simulate", "Simulate"]]) {
          await page.locator("#rail .rail-steps").getByRole("link", { name }).dispatchEvent("pointerdown", { bubbles: true });
          await page.waitForTimeout(300);
          const tip = page.locator(".rail-tip.on");
          assert.equal(await tip.textContent(), text);
          const [t, bar] = [await tip.boundingBox(), await page.locator("#rail").boundingBox()];
          assert.ok(t.y + t.height <= bar.y && t.x >= 0 && t.x + t.width <= w, "the name sits above its icon, on the screen");
        }
        await page.getByRole("button", { name: "More" }).click();
        for (const name of ["Replay by date", "My company", "Forecast scores", "For developers"]) assert.ok(await page.locator("#rail").getByRole("link", { name }).isVisible(), `${name} is in the phone menu`);
        await page.getByRole("button", { name: "More" }).click();
        await page.locator(".case", { hasText: "Yotpo" }).click();
        await page.waitForFunction(() => /Yotpo/.test(document.querySelector(".panel.right h1")?.textContent || ""), null, { timeout: 20000 });
        await page.locator(".sheet-grip").click();
        await page.waitForTimeout(700);
        assert.ok((await page.locator("#sheet").boundingBox()).height > sheet.height, "tapping the grip opens the sheet");
        await page.reload({ waitUntil: "domcontentloaded" });
        await insight(page);
        await liveRun(page);
      }
      assert.deepEqual(errors, [], `${w}x${h} ${theme}: ${errors.join("; ")}`);
      await ctx.close();
    }
  }
  // A browser that kept a Footprint profile with a sector must still load the app.
  {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => localStorage.setItem("cascade-footprint-v3", JSON.stringify({ sociSectors: ["food-grocery"], suppliers: ["Inghams"] })));
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "/live", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    assert.deepEqual(errors, [], "a saved sector does not stop the app");
    await settle(page);
    await ctx.close();
  }
  // A Footprint route is exposure: "your organisation" is never drawn with a consequence order.
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(base + "/footprint", { waitUntil: "domcontentloaded" });
    await page.locator("details.known summary").click();
    const box = page.locator('input[aria-label="Suppliers and providers"]');
    await box.fill("Inghams");
    await box.dispatchEvent("change");
    await page.getByRole("button", { name: "Find my exposure" }).click();
    const you = page.locator('.stage .node[data-id="you"]');
    await you.waitFor({ state: "attached", timeout: 45000 });
    assert.match(await you.getAttribute("aria-label"), /Possible exposure/);
    assert.doesNotMatch(await you.getAttribute("aria-label"), /Order \d/);
    await ctx.close();
  }
  console.log("Headless Chrome E2E (4 viewports x 2 themes x 9 routes, guided steps, CSP, axe, journeys, reduced motion): ALL PASSED");
} finally {
  await browser.close();
  srv.close();
}
