<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
  <img src="docs/banner-light.svg" alt="Telegraph Cascade" width="1280">
</picture>

# Telegraph Cascade

> **Community continuation.** This is a community continuation of zkasuran's Telegraph Cascade, restored on 27 December 2026 while the original is offline (its site, telegraph-cascade.vercel.app, and its repository, github.com/zkasuran/telegraph-cascade, no longer load). The design and the original code are zkasuran's, used under the Apache License 2.0. See [who built what](#who-built-what) and [what changed](#what-changed).

Follow an Australian cyber incident through every organisation, industry, region and market it reaches. Each step on the map carries its evidence, the question that found it and the Telegraph miner that answered.

[Deploy your own](DEPLOY.md) · [Plan and builder requests](docs/PLAN.md) · [Developer quickstart](docs/QUICKSTART.md) · [Sources](DATA-SOURCES.md) · [Security](SECURITY.md)

![Node](https://img.shields.io/badge/Node-24-142038) ![MCP](https://img.shields.io/badge/MCP-JSON--RPC-087d76) ![Licence](https://img.shields.io/badge/licence-Apache--2.0-087d76)

<img src="docs/screens/live-dark.png" alt="The five others affected after Woolworths was hit, in one panel beside the map" width="100%">

| Phone | Detonate | Evidence |
|---|---|---|
| <img src="docs/screens/phone-sheet.png" alt="Phone layout with the map above a bottom sheet" width="260"> | <img src="docs/screens/detonate-dark.png" alt="Simulated 30-day Telstra disruption" width="420"> | <img src="docs/screens/inspector-light.png" alt="Inghams inspector with money, chain and quotes" width="420"> |

## What it does

Cascade starts from one incident and keeps asking questions. Every answer that names a new organisation, figure or relationship becomes the next question.

1. **Discover.** The monitor reads Australian cyber headlines (through Telegraph when a Telegraph key is set, otherwise asked at the miner's own endpoint). A company becomes a candidate incident only when its own ASX announcement confirms a cyber incident.
2. **Establish.** The organisation's dated notices and its ASX announcements, read in full by an extraction miner, give confirmed facts, figures and the affected areas.
3. **Expand.** Documented supplier and customer links, displaced demand, investor reaction and shared infrastructure are requested from specialist miners.
4. **Follow.** Every organisation shown to be affected becomes a new starting point. Companies named in coverage are checked against their own disclosures before they appear on the map.
5. **Verify.** Quotes are re-read from the original document by a second miner. Supplier and customer quotes of the saved maps were also re-read by the second page reader, and by the first one where the second could not. Each is marked matched, not found, page not readable or read again by the same reader, and only a match counts: a reader that also found a quote is no check on it. Today's share price is shown beside the closes, and is not counted as a second source because they share feeds.
6. **Keep history.** Each run is a new version. Earlier versions stay readable, and the change set between versions is signed and sent to webhooks.

The Woolworths cascade, from saved live runs: Woolworths' $180M sales impact (its ASX notice), Inghams' $10M to $20M earnings estimate and its withdrawn guidance (Inghams' ASX notice, quote matched), Endeavour Group's affected systems (its ASX notice), Coles' $360M estimated gain (Coles via ABC), possible beneficiaries named by an analyst, investor reaction relative to the S&P/ASX 200, the wholesale customers and poultry sector that Inghams itself names, and the providers these organisations share in public DNS.

## Evidence on the map

| Status | Meaning | On the map |
|---|---|---|
| Confirmed | The organisation itself, or the origin, published the effect | Solid node, ring |
| Named in disclosure | A company's own notice names this group as affected; size not stated | Rounded square |
| Estimate | A named source (company or analyst) estimated it | Dashed outline |
| Documented link | A public document records the relationship; no source states an effect | Hollow node, dotted line |
| Observed | Market data or public DNS when read | Square or diamond |
| Simulation | Detonate only, always labelled | Violet, banner on the map |

Colour shows the order of consequence (origin, 1st, 2nd, 3rd, 4th+).

An organisation is counted as **affected** only when a source says it was affected (being named as where business may move, an assumption or an uncertain statement is not enough) (or gained) and ties that to the incident or to an organisation already counted: its own announcement, another company's disclosure, a news report (shown as reported, unverified) or a named estimate with a figure. A supplier or customer link, a shared provider, a share price move or a headline naming both is **possible exposure**: drawn faint and dashed, counted separately, with no order number. The API and MCP give each organisation `standing` (`consequence` or `possible`), `depth` for consequences and `linkSteps` for the rest. Halo size shows a quantified amount: red for losses, green for estimated gains. Moving dashes show the direction consequences travel. A loss at one organisation is never counted as a gain at another, a shared provider is exposure rather than evidence of a common attack, and probabilities are shown only where a scored model exists (Forecast scores). Everything else says "not estimated".

## Modes

| Route | What you can do |
|---|---|
| 1. Current hacks `/live` | Pick the incident to follow. One button at the foot of the panel leads through the five steps. |
| 2. Affected companies `/affected` | Who was affected and who might be. Select any name for its chain, money, quotes, verification and the calls behind it. |
| 3. Loss so far `/money` | Losses, displaced demand and investor reaction across the cascade, each with its basis and source. |
| 4. Providers and further loss `/providers` | What another week would cost, where a named source gives a figure; what could happen next, with how earlier forecasts did; where two providers agree, and what only one of them covers; services the companies share. Run the investigation now and watch the map grow as answers stream in. |
| 5. Simulate `/detonate` | Best, baseline and worst case change which unconfirmed consequences count; confirmed facts stay fixed. Or simulate a 24-hour, 7-day or 30-day disruption of a shared provider (AWS Sydney, Akamai, Microsoft...) or an organisation (Telstra, Australia Post...). Dependants come from evidence; timing comes from how real cascades unfolded (for example Endeavour disclosed 6 days after Woolworths, Inghams 11). Paste contract terms to compute what is owed at each length. Power grid targets cover the five AEMO regions: enter the states where you operate and your hours of backup power to see when your sites would be exposed. Port of Melbourne shows that no evidence exists yet instead of drawing guesses. |
| Replay `/replay` | Drag or play the timeline. Nodes, statuses, money, investor reaction and shaded regions change to what was published by that day only. |
| My company `/footprint` | Say what you do in your own words, with an optional website domain. Two miners from different builders are asked, through Telegraph, what that relies on, what lies behind each thing, and who relies on you. Their answers are shown as unchecked suggestions with who said what; organisations they name are looked up in the saved incident maps, and incidents on record are kept apart from what could happen. When a domain is given, SkyClaim DNS (#6769) also checks its public name servers live against the saved incident maps without sending the domain to those two miners. No situations or answers are stored in advance. Or name your suppliers, customers, domain, regions and industries. Cascade finds every route a cascade could take to reach you, including through shared providers you never chose together, cross-checks your domain's name servers with SkyClaim DNS (#6769), and draws it on the map. For the states where you operate it also lists the grid events AEMO reported on a chosen day, with AEMO's words and notice links; WA and the NT are outside that market and show as not covered. |
| Forecast scores `/calibration` | Opens with the hack you came from, in plain words. Then Brier scores for resolved forecasts, each beside the simple baseline "same as last time": Woolworths state bulletins, and dated share price forecasts on five listed companies settled by Hindcast. Unresolved forecasts stay open. |
| Developers `/developers` | REST, streaming, MCP and webhook examples, the miners in use and the capabilities still missing. |

Layouts: phones and portrait tablets get a bottom sheet with snap points over a full-height map; landscape phones get a side sheet; larger screens get one panel beside the map, with a slim menu that opens on hover. Companies sit at their head offices anywhere in the world; the map opens on Australia and a note says who is overseas. The map switches between geography and rings by order of consequence with an animated morph. Motion follows `prefers-reduced-motion`.

**Critical infrastructure.** Footprint takes the sectors as named in section 8D of the [Security of Critical Infrastructure Act 2018](https://www.legislation.gov.au/C2018A00029/latest/text). It says duties may apply; it does not decide whether they do, and it is not legal advice.

## Telegraph integration

Every intelligence request goes through `api/_lib/telegraph.js` as a **Telegraph direct miner request**:

| Server setting | Transport | Path |
|---|---|---|
| `TELEGRAPH_PRIVATE_KEY` (funded escrow wallet) | `telegraph-escrow` | `POST {TELEGRAPH_URL}/engine/v1/ask/{miner}`; the 402 escrow challenge is signed (EIP-191) and the ask is sent again with `X-PAYMENT` |
| `TELEGRAPH_API_KEY` (Anjoman key) | `telegraph-key` | `POST {TELEGRAPH_API_URL}/engine/ask/{miner}`, paid by the account |
| neither | `direct-endpoint` | the miner's registered endpoint, labelled "not via Telegraph" on every finding |

A miner that is still pending validation cannot be routed by the node yet; Cascade then asks its registered endpoint and records the fallback reason. `CASCADE_MAX_ASK_USD` (default 0.05) caps one call and `CASCADE_DAILY_LIMIT_USD` (default 1.00) caps the day, counted in shared storage for every path that asks a miner; MCP has its own share. Each call first sets aside the miner's current listed price. See [docs/TELEGRAPH_SETUP.md](docs/TELEGRAPH_SETUP.md). Gaps in the earlier limit were found by onchaindc. The signing was checked against viem and against the live node, which accepted the signed escrow header and refused only for the empty balance of an unfunded test wallet.

**The saved snapshots in `public/data/cascades` were produced without Telegraph credentials, so their calls show `direct-endpoint`.** Set one of the keys above in the host and the scheduled cycle and "Investigate now" route through Telegraph, with receipts and costs in each call record.

To turn on paid calls, see [docs/TELEGRAPH_SETUP.md](docs/TELEGRAPH_SETUP.md).

### Miners in use

| Capability | Miner | Builder | Used for |
|---|---|---|---|
| Documented links, shared DNS providers, outage simulation, replay records | #7039 `osuwon-footing` | ace-coderr | Supply chain expansion, infrastructure layer, Detonate, Footprint |
| Independent name server check | #6769 `skyclaim-dns-ip-v1` | kellycryptos (SkyClaim) | Checking Footing's name server records; a disagreement is shown, not resolved |
| Where spending moved | #7083 `spillway` | Spillway | Displaced demand and beneficiaries |
| ASX continuous disclosure | #7054 `asx-announcements` | AdversarialEval | Confirming effects, discovery |
| Reported annual revenue | #7055 `asx-company-facts` | AdversarialEval | Revenue at stake per outage length in Follow the money |
| Document text | #5230 `zk-docgraph` | zkasuran | Reading notices in full, quote verification |
| Second reader for the notice check | #6121 `txlens` | Sireadell | Confirming a notice's title and wording |
| ASX price | #7052 `truvian-asx-price` | Truvian | Share price reaction and today's price |
| Headlines | #7065 `truvian-news-headlines` | Truvian | Discovery, media leads |
| Article search | #6762 `countersign-intel` | Countersign | Leads to check |
| Shared SaaS, CDN and cloud providers | #6763 `countersign-enrich` | Countersign | Footprint shared provider check across all saved cascades |
| Contract and regulator consequences | #7040 `sensei-disruption-cost` | defisensei-maxxing | Detonate contract results |
| Grid supply events | `aemo-grid-events`, not registered yet, asked at its public endpoint | Chrysolite (investor567768) | Footprint power grid route |

The service status sample asks `nightshift-netmonitor` (#6272, by onchaindc), which is sent the host name only, and checks it against `server-uptime` on TxLens (#6121). A refusal such as 403 reads as "restricted", not "down". If only one answers, the result says it is one check. To change any of these, edit [`api/_lib/sources.js`](api/_lib/sources.js).

Capabilities still missing are listed in [docs/PLAN.md](docs/PLAN.md) and in the product.

## API

```bash
base=http://127.0.0.1:4972   # or your deployment's address
curl -s "$base/api/cascade"                                        # incidents, versions, discovered, miners, gaps
curl -s "$base/api/cascade?id=au-woolworths-dc&as_of=2026-12-15"     # what was published by that date
curl -s "$base/api/cascade?id=au-woolworths-dc&trace=org:inghams"    # chain of evidence to one node
curl -N "$base/api/cascade?id=au-woolworths-dc&live=1"               # run now, server-sent events
curl -s "$base/api/detonate" -H 'content-type: application/json' -d '{"target":"Telstra","durationHours":720,"scenario":"worst"}'
curl -s "$base/api/detonate" -H 'content-type: application/json' -d '{"target":"grid:sa1","durationHours":168,"states":["SA"],"backupHours":48}'
curl -s "$base/api/footprint" -H 'content-type: application/json' -d '{"domain":"example.com.au","suppliers":["Inghams"],"states":["QLD"]}'
curl -s "$base/api/footprint" -H 'content-type: application/json' -d '{"states":["SA","WA"],"gridDate":"2026-11-12"}'   # a real loss of supply
curl -s "$base/api/mcp" -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

| Endpoint | Purpose |
|---|---|
| `GET /api/cascade` | Index, `?id=` cascade, `&as_of=` replay, `&trace=` chain, `&history=1` versions, `&version=` an earlier version, `&live=1` streamed run |
| `GET/POST /api/detonate` | Targets, scenarios and observed lags; run a labelled simulation |
| `POST /api/footprint` | Routes from cascades to your organisation |
| `POST /api/mcp` | 16 tools, including `cascade_get_cascade`, `cascade_trace`, `cascade_run_investigation`, `cascade_detonate`, `cascade_footprint`, `cascade_history` |
| `GET /api/signals?run=1` | Scheduled cycle (cron secret): discovery, re-investigation, versions, signed webhooks |
| `GET /api/incidents`, `/api/signals`, `/api/live-feed`, `/api/market`, `/api/investigate`, `/api/webhooks` | Case files, notice monitor, live telemetry, quotes, notice checks, signed sample |

Webhooks: set `CASCADE_WEBHOOK_URL` (https) and `CASCADE_WEBHOOK_SECRET`. Each cycle posts `cascade.changed` with new organisations, status changes and new findings per incident, signed as `X-Cascade-Signature-256: sha256=<HMAC-SHA256 of the raw body>`. The notice monitor posts `cascade.incident.material_delta` with the new or changed notice checks in `events`, signed the same way. `GET /api/webhooks` shows a sample of each, built by the functions that send them.

## Run and test

```bash
npm ci
npm run dev                  # http://127.0.0.1:4972 with production headers
node tools/bake_cascades.mjs # re-run every investigation and save the snapshots
bash verify.sh               # unit, contract, evidence ledger and browser gates (CASCADE_OFFLINE=1 skips live calls)
```

`api/_lib/telegraph.js` transports and signing · `capabilities.js` miner registry and normalisers · `cascade.js` the autonomous investigation · `detonate.js`, `footprint.js`, `discover.js`, `cycle.js` · `public/core.js` shared projections (as-of, paths, diffs) used by browser and API alike · `public/stage.js` and `layout.js` the map.

## Limits

- A source that times out is tried once more before the run is treated as incomplete. Each attempt waits at most 25 seconds, and neither attempt may pass the deadline set below the function's time limit.
- Order follows evidence of effect, not supplier links, so several saved maps show no confirmed consequences yet. Today the dependency miner holds 40 public links, so most chains of possible exposure stop at two or three links. Frontier nodes say so and the open questions are listed.
- Investor reaction comes from Truvian #7052 `/reaction` (closes from CNBC and Yahoo Finance, against the S&P/ASX 200), through Telegraph when a key is set and directly otherwise. Where only one of the two holds a date, the result says so. If the miner gives no usable answer, Cascade reads Yahoo Finance alone and labels it.
- Headquarters come from Wikidata and place a node on the map; they are not evidence of where an effect happened. Region shading comes only from the organisation's own notices.
- Regulator duties need contract terms or facts the obligations miner can match; without them nothing is shown.
- The schedule runs once a day on a Vercel free plan.
- Live runs are capped at 3 a day and 2 per visitor (`CASCADE_DAILY_LIVE_RUNS`, `CASCADE_VISITOR_LIVE_RUNS`). Past the cap the saved map is shown with its date. Saved maps reach other visitors within about 15 minutes.
- The Woolworths and Bunnings sites refuse automated reads, so their pages can show as not read. A run that would lose something for that reason does not replace the saved map.

## Who built what

| Builder | Contribution |
|---|---|
| zkasuran | Telegraph Cascade: the idea, design, investigation engine and interface. Miner #5230 `zk-docgraph` |
| investor567768 (Chrysolite) | Power grid route in My footprint, and the grid events endpoint |
| ace-coderr | The Bazaarvoice incident, six fixes, this restoration. Miner #7039 `osuwon-footing` |
| Spillway | Miner #7083 `spillway` |
| AdversarialEval (Ritapossible) | Miners #7054 `asx-announcements` and #7055 `asx-company-facts`; revenue at stake in Follow the money |
| Truvian (mrnetwork0001) | Miners #7052 `truvian-asx-price` and #7065 `truvian-news-headlines` |
| Countersign (ANThonyRix) | Miners #6762 `countersign-intel`, #6763 `countersign-enrich` and #6596 `countersign-maritime` |
| defisensei-maxxing | Miner #7040 `sensei-disruption-cost` |
| Sireadell | Miner #6121 `txlens` |
| Kelly (kellycryptos) | Miner #6769 `skyclaim-dns-ip-v1` (SkyClaim DNS Lookup) and the name server cross-check that uses it; suggested `truvian-asx-price` (#7052) as the share price source; the map controls for maritime and money owed links |
| NFT KING (nftkingiii) | The guided five-step design, the whole-world map, head office places and the phone menu names. Miner #7082 Hindcast, which settles the share price forecasts |
| onchaindc | Miner #6272 `nightshift-netmonitor`; found that the job's flat price can exceed what is left of a limit, and rechecked the shared spending limit |
| MONEY OWED | Miner #7116 `moneyowed-supplier-links`, asked for public contracts |
| AsuraProof | The four miners the original also used (#6659, #6664, #6835, #7046), currently offline. The share price is now read from Truvian's #7052; agreeing with ASX's quote is not counted as verification, because #7052 reads ASX's feed |

## What changed

- Company names and tickers match whole words only; a wrong share code is dropped.
- Replay shows only what was published by the chosen day.
- A failed quote check lowers the finding and removes its amount.
- A failed storage read never replaces the version list, and a failed or partial run never replaces a good map.
- A live run stays on screen when it finishes, with every node named.
- Sources that are down show as unavailable instead of an old or stand-in value. `txlens` replaces the offline second reader.
- Daily and per-visitor limits on live runs, fewer storage reads, and more caching.
- Links to the old site are replaced by one setting, `CASCADE_SITE_URL`.

The file by file list is in [CHANGES.md](CHANGES.md).

## Licence

[Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for third-party terms. Contributions are accepted under the same licence (section 5).
