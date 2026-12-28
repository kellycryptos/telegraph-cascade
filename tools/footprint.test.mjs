// SPDX-License-Identifier: Apache-2.0
// Footprint shared SaaS and CDN coverage via Countersign Enrich (#6763) inside the shared budget.
import test from "node:test";
import assert from "node:assert/strict";
import { MINERS, readEnrichment } from "../api/_lib/capabilities.js";
import { footprint } from "../api/_lib/footprint.js";
import { COST } from "../api/_lib/budget.js";
import { withAllowance } from "../api/_lib/telegraph.js";

test("readEnrichment normalises provider names and separates verification-only TXT records", () => {
  const parsed = readEnrichment({
    domain: "Example.com.au",
    checked_at: "2026-12-27T18:00:00Z",
    shared_infrastructure: [
      { vendor: "Microsoft 365 / Azure", category: "cloud", evidence: "DNS record: TXT MS=ms16153605" },
      { vendor: "Google Workspace / Cloud", category: "cloud", evidence: "DNS record: TXT google-site-verification=abc" },
      { vendor: "AWS (Route53 / CloudFront)", category: "cloud", evidence: "DNS record: NS ns-101.awsdns-12.org." },
      { vendor: "Akamai", category: "cdn", evidence: "DNS record: NS a6-66.akam.net." },
      { vendor: "Yotpo", category: "saas", evidence: "HTML script: staticw2.yotpo.com" },
      { vendor: "Shopify", category: "saas", evidence: "HTTP header: x-shopid" },
    ],
  });
  assert.equal(parsed.domain, "example.com.au");
  assert.equal(parsed.checkedAt, "2026-12-27");
  const byName = new Map(parsed.providers.map((p) => [p.provider, p]));
  assert.equal(byName.get("Microsoft").strength, "verification only");
  assert.equal(byName.get("Google").strength, "verification only");
  assert.equal(byName.get("Amazon").strength, "in use now");
  assert.equal(byName.get("Akamai").strength, "in use now");
  assert.equal(byName.get("Yotpo").strength, "in use now");
  assert.equal(byName.get("Shopify").strength, "in use now");
});

test("footprint matches #6763 SaaS and CDN providers across all saved cascades, deduplicates with Footing, and skips verification-only tokens", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    if (u.host === "countersign.ink" && u.pathname.includes("/countersign-enrich/enrich")) {
      return new Response(
        JSON.stringify({
          domain: "shop-example.com.au",
          checked_at: "2026-12-27T18:00:00Z",
          shared_infrastructure: [
            { vendor: "Microsoft 365 / Azure", category: "cloud", evidence: "DNS record: TXT MS=ms99999" },
            { vendor: "Shopify", category: "saas", evidence: "HTTP header: x-shopid" },
            { vendor: "Yotpo", category: "saas", evidence: "HTML script: staticw2.yotpo.com" },
            { vendor: "Akamai", category: "cdn", evidence: "DNS record: NS a6-66.akam.net." },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.host === "osuwon-footing.ace-won.workers.dev") {
      return new Response(
        JSON.stringify({
          result: {
            organisations: [
              {
                domain: "shop-example.com.au",
                records: [{ provider: "Akamai", service: "Akamai Edge DNS", strength: "in use now" }],
              },
              {
                domain: "woolworths.com.au",
                records: [{ provider: "Akamai", service: "Akamai Edge DNS", strength: "in use now" }],
              },
            ],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const r = await footprint({ domain: "shop-example.com.au", env: {} });
    assert.ok(r.self.providers.includes("Shopify"));
    assert.ok(r.self.providers.includes("Yotpo"));
    assert.ok(r.self.providers.includes("Akamai"));
    assert.ok(!r.self.providers.includes("Microsoft"), "verification-only TXT tokens are not listed as active providers");

    const shared = r.routes.filter((x) => x.route === "shared provider");
    assert.ok(
      shared.some((x) => x.incidentId === "au-yotpo-retail" && x.via === "org:yotpo" && x.provider === "Yotpo"),
      "matches SaaS cascade origin directly",
    );
    assert.ok(
      shared.some((x) => x.incidentId === "au-yotpo-retail" && x.viaName === "billini.com" && x.provider === "Shopify"),
      "matches saved cascade domains beyond the 10-domain live DNS cap",
    );
    const wowAkamai = shared.filter((x) => x.incidentId === "au-woolworths-dc" && x.via === "org:woolworths group" && x.provider === "Akamai");
    assert.equal(wowAkamai.length, 1, "deduplicates routes found by both #7039 and #6763");
    assert.ok(
      shared.every((x) => /A shared provider is exposure, not evidence of a common attack/.test(x.statement)),
      "every shared provider route keeps the attribution disclaimer",
    );
    assert.ok(r.calls.some((c) => c.miner.id === MINERS.enrichment.id && c.ok), "records #6763 in calls provenance");
  } finally {
    globalThis.fetch = real;
  }
});

test("footprint #6763 enrichment stays inside the shared Telegraph allowance", async () => {
  const real = globalThis.fetch;
  const paidUrls = [];
  globalThis.fetch = async (url) => {
    const s = String(url);
    if (/\/engine\//.test(s)) {
      paidUrls.push(s);
      return new Response(JSON.stringify({ result: { result: {}, cost_usd: 0.01 } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    // The node's record of a miner, with its listed price. Without one each call would reserve the per-call maximum.
    const id = s.match(/\/api\/miners\/(\d+)$/)?.[1];
    const record = id ? { miner: { registration_id: Number(id), activation_status: "active", validation: [{ routable: true }], min_price_usdc: "10000" } } : {};
    return new Response(JSON.stringify(record), { status: 200, headers: { "content-type": "application/json" } });
  };
  const keyEnv = { TELEGRAPH_API_KEY: "tgk_" + "y".repeat(24), TELEGRAPH_URL: "https://node.priced.example" };
  try {
    const bare = await footprint({ domain: "budget-check.com.au", env: keyEnv });
    assert.equal(paidUrls.length, 0, "sends zero paid calls without an allowance");
    assert.ok(bare.calls.some((c) => c.miner.id === MINERS.enrichment.id && /No spending allowance/.test(c.error)));

    const allowance = { usd: COST.footprint, spent: 0, closed: false };
    await withAllowance(allowance, () => footprint({ domain: "budget-check.com.au", env: keyEnv }));
    assert.ok(paidUrls.some((u) => u.includes(`/engine/ask/${MINERS.enrichment.id}`)), "routes #6763 through Telegraph");
    assert.ok(allowance.spent <= COST.footprint + 1e-9, `spent ${allowance.spent} stays inside COST.footprint (${COST.footprint})`);
  } finally {
    globalThis.fetch = real;
  }
});

test("An item with no evidence text is not in use now, and neither is any ownership token", () => {
  const parsed = readEnrichment({
    shared_infrastructure: [
      { vendor: "Salesforce", category: "saas" },
      { vendor: "Okta", category: "saas", evidence: "   " },
      { vendor: "Zendesk", category: "saas", evidence: "DNS record: TXT apple-domain-verification=abc" },
      { vendor: "Akamai", category: "cdn" },
      { vendor: "Akamai", category: "cdn", evidence: "DNS record: NS a6-66.akam.net." },
    ],
  });
  const strength = Object.fromEntries(parsed.providers.map((p) => [p.provider, p.strength]));
  assert.deepEqual(strength, { Salesforce: "no evidence", Okta: "no evidence", Zendesk: "verification only", Akamai: "in use now" });
  assert.equal(parsed.checkedAt, null, "a missing date stays missing");
});

const answers = (body, status = 200) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
async function withMiners({ enrich }, run) {
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    if (u.host === "countersign.ink" && u.pathname.includes("/enrich")) return enrich();
    if (u.host === "osuwon-footing.ace-won.workers.dev") {
      const records = [{ provider: "Akamai", service: "Akamai Edge DNS", strength: "in use now" }];
      // Footing is asked about a few domains at a time; it answers for those.
      const asked = u.searchParams.get("domains").split(",");
      return answers({ result: { organisations: asked.map((d) => ({ domain: d, read_at: "2026-12-27T17:00:00Z", records })) } });
    }
    return answers({});
  };
  try {
    return await run();
  } finally {
    globalThis.fetch = real;
  }
}

test("A shared provider route says when it was checked live and when the map was saved", async () => {
  const domain = "dates-example.com.au";
  const enrich = () => answers({ domain, checked_at: "2026-12-27T18:00:00Z", shared_infrastructure: [{ vendor: "Shopify", category: "saas", evidence: "HTTP header: x-shopid" }] });
  const r = await withMiners({ enrich, domain }, () => footprint({ domain, env: {} }));
  const shared = r.routes.filter((x) => x.route === "shared provider");
  assert.ok(shared.some((x) => x.provider === "Shopify") && shared.some((x) => x.provider === "Akamai"), "one route from each check");
  for (const x of shared) assert.match(`${x.checkedAt} ${x.mapDate}`, /^2026-12-27 2026-\d\d-\d\d$/);
});

test("A failed or unreadable SaaS check leaves Footing's answer standing", async () => {
  const cases = [
    ["down-example.com.au", () => answers("Bad gateway", 502)],
    ["drop-example.com.au", () => Promise.reject(Error("fetch failed"))],
    ["odd-example.com.au", () => answers({ shared_infrastructure: [null, { vendor: { a: 1 }, evidence: 5 }], checked_at: 7 })],
  ];
  for (const [domain, enrich] of cases) {
    const r = await withMiners({ enrich, domain }, () => footprint({ domain, env: {} }));
    assert.ok(r.routes.some((x) => x.route === "shared provider" && x.provider === "Akamai"), domain);
  }
  const failed = await withMiners({ enrich: () => answers("Bad gateway", 502), domain: "down2-example.com.au" }, () => footprint({ domain: "down2-example.com.au", env: {} }));
  assert.equal(failed.sharedCheck.answered, false);
});

test("footprint cross-checks Footing (#7039) NS records with SkyClaim DNS (#6769) and preserves both sides on disagreement", async () => {
  const real = globalThis.fetch;
  const runCase = async (domain, dnsReply) => {
    globalThis.fetch = async (url) => {
      const u = new URL(url);
      if (u.host === "skyclaimpro.vercel.app") return dnsReply();
      if (u.host === "countersign.ink" && u.pathname.includes("/enrich")) return answers({ domain, checked_at: "2026-12-28T00:00:00Z", shared_infrastructure: [] });
      if (u.host === "osuwon-footing.ace-won.workers.dev") {
        const asked = u.searchParams.get("domains").split(",");
        return answers({
          result: {
            organisations: asked.map((d) => ({
              domain: d,
              read_at: "2026-12-28T00:00:00Z",
              records: [{ record_type: "NS", hostname: d, record: "a1-20.akam.net.", provider: "Akamai", service: "Akamai Edge DNS", strength: "in use now" }],
            })),
          },
        });
      }
      return answers({});
    };
    return footprint({ domain, env: {} });
  };
  try {
    const agreed = await runCase("agree-dns.com.au", () =>
      answers({ domain: "agree-dns.com.au", record_type: "NS", has_record: true, dns_status: 0, resolver: "dns.google", values: ["a1-20.akam.net."] }),
    );
    assert.equal(agreed.dnsCheck.status, "agreed");
    assert.equal(agreed.dnsCheck.matched, true);
    assert.equal(agreed.dnsCheck.disagreed, false);
    assert.ok(agreed.calls.some((c) => c.miner.id === MINERS.dnsCheck.id && c.ok));

    const disagreed = await runCase("disagree-dns.com.au", () =>
      answers({ domain: "disagree-dns.com.au", record_type: "NS", has_record: true, dns_status: 0, resolver: "dns.google", values: ["ns1.cloudflare.com."] }),
    );
    assert.equal(disagreed.dnsCheck.status, "disagreed");
    assert.equal(disagreed.dnsCheck.disagreed, true);
    assert.deepEqual(disagreed.dnsCheck.footing, ["Akamai"]);
    assert.deepEqual(disagreed.dnsCheck.dnsCheck, ["Cloudflare"]);
    assert.ok(disagreed.self.providers.includes("Akamai"), "keeps Footing provider");
    assert.ok(disagreed.self.providers.includes("Cloudflare"), "keeps SkyClaim DNS provider");
    assert.ok(disagreed.routes.some((x) => x.route === "shared provider" && x.provider === "Akamai"), "preserves Footing routes");
    assert.ok(
      disagreed.routes.some((x) => x.route === "shared provider" && x.provider === "Cloudflare" && /both kept for review/.test(x.statement)),
      "adds SkyClaim DNS shared-provider routes without dropping Footing",
    );

    const failed = await runCase("failed-dns.com.au", () => answers("Bad gateway", 502));
    assert.equal(failed.dnsCheck.status, "not-checked");
    assert.equal(failed.dnsCheck.disagreed, false);
    assert.ok(failed.routes.some((x) => x.route === "shared provider" && x.provider === "Akamai"), "failed #6769 leaves Footing standing");
  } finally {
    globalThis.fetch = real;
  }
});
