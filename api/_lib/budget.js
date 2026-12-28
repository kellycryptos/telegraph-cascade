// SPDX-License-Identifier: Apache-2.0
// The day's paid spend, kept in private Blob storage so that every server instance sees one figure.
// Before anything that may pay a miner, the most it may cost is set aside; telegraph.js pays for nothing outside
// such an allowance. What is not used is given back. If a run is cut off, the whole amount stays counted.
//   CASCADE_DAILY_LIMIT_USD   default 1.00 (test USDC): live runs, API requests, MCP and the daily job together
//   CASCADE_MCP_DAILY_USD     default 0.25: the most of it that MCP may use
//   CASCADE_JOB_RESERVE_USD   kept back from everything else until the daily job has run; 0 keeps none. Unset, it is
//                             what the map whose turn it is may need, from 0.40 to three quarters of the limit
import { config, transport, withAllowance, PRICE_USD } from "./telegraph.js";
import { readState, updateShared } from "./blob.js";
import { latest, turnOrder } from "./store.js";
import { INCIDENTS } from "./records.js";

// Each reservation writes the count twice. Twelve a day keeps writes well inside Blob's free 2,000 a month.
export const MAX_RESERVATIONS = 12;
export const MCP_RESERVATIONS = 3;
/** The most one request to each of these may cost. */
export const COST = { investigate: 0.05, footprint: 0.06, detonate: 0.05, situation: 0.03, situationDns: 0.04 };
const cents = (v) => Math.round(v * 10_000) / 10_000;
const amount = (v, fallback) => (/^\d+(\.\d+)?$/.test(String(v ?? "").trim()) ? Number(v) : fallback);

/** Whether this deployment pays for its requests. Without a Telegraph key, miners are asked directly and free. */
export const paid = (env = process.env) => transport(env).startsWith("telegraph");

/** The most one incident run may cost: half as much again as the paid calls of the saved run. */
export function runEstimate(map) {
  const calls = (map?.calls || []).filter((c) => c.miner?.id && c.transport !== "public-data" && !c.reused).length;
  return cents(Math.max(15, Math.ceil((calls || 27) * 1.5)) * PRICE_USD);
}

const blank = () => ({ usd: 0, runs: 0, mcp: { usd: 0, runs: 0 } });
const RESET = "The count resets at 00:00 UTC.";

// So that small spends cannot keep a large map waiting, the job's part covers the map whose turn it is.
let turn = { until: 0, need: 0 };
export async function jobReserve(env = process.env) {
  const limit = config(env).dailyLimitUsd;
  const set = amount(env.CASCADE_JOB_RESERVE_USD, null);
  if (set !== null) return Math.min(set, limit);
  if (Date.now() >= turn.until)
    try {
      const [first] = await turnOrder(INCIDENTS.map((i) => i.id));
      turn = { until: Date.now() + 5 * 60_000, need: runEstimate(await latest(first)) };
    } catch {}
  return cents(Math.min(Math.max(0.4, turn.need), limit * 0.75));
}

function refusal(state, usd, env, share, job, reserve) {
  const limit = config(env).dailyLimitUsd;
  // Until the daily job has run, part of the money and one of the runs are kept for it.
  const held = job || state.job ? 0 : reserve;
  const kept = held ? `, and ${held.toFixed(2)} of it is kept for the daily job until it has run (05:00 UTC)` : "";
  if (state.runs >= MAX_RESERVATIONS - (held ? 1 : 0)) return `Today's ${MAX_RESERVATIONS} paid runs have been used${held ? ", keeping one for the daily job" : ""}. ${RESET}`;
  if (share === "mcp") {
    const own = amount(env.CASCADE_MCP_DAILY_USD, 0.25);
    if (state.mcp.runs >= MCP_RESERVATIONS) return `MCP has used its ${MCP_RESERVATIONS} paid runs for today. ${RESET}`;
    if (state.mcp.usd + usd > own + 1e-9)
      return `MCP may use ${own.toFixed(2)} test USDC a day. ${state.mcp.usd.toFixed(2)} is used or set aside and this may need ${usd.toFixed(2)}, so it was not started. ${RESET}`;
  }
  if (usd <= 0 || state.usd + usd > limit - held + 1e-9)
    return `Today's spending limit is ${limit.toFixed(2)} test USDC${kept}. ${state.usd.toFixed(2)} is used or set aside and this run may need ${Math.max(0, usd).toFixed(2)}, so it was not started. ${RESET}`;
  return null;
}

const memory = new Map();
const NO_SAVE = "Paid requests are paused: today's spend could not be read or saved.";
// Refusals that will not change soon are remembered, so repeated requests cost no storage operations.
const refused = new Map();

// Applies `edit` to today's count. Returns a refusal, or null once the change is saved. With `dry`, only looks.
async function change(day, env, edit, dry = false) {
  if (!env.BLOB_READ_WRITE_TOKEN) {
    if (env.VERCEL) return "Paid requests are off on this deployment: it has no storage to count the spend.";
    const state = structuredClone(memory.get(day) || blank());
    const no = edit(state);
    if (!no && !dry) memory.clear(), memory.set(day, state);
    return no;
  }
  const name = `cascade/spend/${day}.json`;
  if (dry) {
    try {
      return edit((await readState(name)) ?? blank());
    } catch {
      return NO_SAVE;
    }
  }
  const saved = await updateShared(name, edit, blank);
  return saved === undefined ? NO_SAVE : saved;
}

const dayNow = () => new Date().toISOString().slice(0, 10);

// Sets money aside. With `upTo`, takes what is left, up to `usd`.
async function claim(day, usd, env, { share, upTo = false, dry = false, job = false } = {}) {
  const reserve = job ? 0 : await jobReserve(env);
  const key = `${day}|${share || ""}|${usd}|${config(env).dailyLimitUsd}|${reserve}|${upTo}|${job}`;
  const hit = refused.get(key);
  if (hit && Date.now() < hit.until) return { message: hit.message };
  let granted = 0;
  const message = await change(
    day,
    env,
    (state) => {
      const left = cents(config(env).dailyLimitUsd - state.usd);
      granted = upTo ? Math.min(usd, left) : usd;
      // Less than a nickel is not worth a run.
      const no = refusal(state, upTo && granted < 0.05 ? 0.05 : granted, env, share, job, reserve);
      if (no) return no;
      state.usd = cents(state.usd + granted);
      state.runs++;
      if (job) state.job = true;
      if (share === "mcp") (state.mcp.usd = cents(state.mcp.usd + granted)), state.mcp.runs++;
      return null;
    },
    dry,
  );
  if (message && message !== NO_SAVE) {
    refused.set(key, { message, until: Date.now() + 60_000 });
    if (refused.size > 500) refused.clear();
  }
  return { message, granted };
}

/** Looks without setting anything aside: null if a run of `usd` would fit, otherwise why not. */
export const whyNot = async (usd, env = process.env, options = {}) =>
  paid(env) ? (await claim(dayNow(), usd, env, { ...options, dry: true })).message : null;

/** Runs `fn` with `usd` set aside. Returns { ran: false, message } when it does not fit. */
export async function withBudget(usd, fn, env = process.env, options = {}) {
  if (!paid(env)) return { ran: true, value: await fn() };
  const day = dayNow();
  const { message, granted } = await claim(day, usd, env, options);
  if (message) return { ran: false, message };
  const allowance = { usd: granted, spent: 0, closed: false };
  try {
    return { ran: true, value: await withAllowance(allowance, fn) };
  } finally {
    // Nothing may be paid for after the count is settled.
    allowance.closed = true;
    const back = (total) => cents(Math.max(0, total - granted + Math.max(0, allowance.spent)));
    await change(day, env, (state) => {
      state.usd = back(state.usd);
      if (options.share === "mcp") state.mcp.usd = back(state.mcp.usd);
      return null;
    });
    refused.clear();
  }
}

/** For one request: the result of `fn`, or an answer saying why it was not run. */
export async function budgeted(usd, fn, env = process.env, options = {}) {
  const done = await withBudget(usd, fn, env, options);
  return done.ran ? done.value : { ok: false, limited: done.message, error: done.message };
}
