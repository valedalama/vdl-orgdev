// Offline guard for scripts/build-validation-sheets.mjs. Issue #19.
// No Notion key and no network: fetch is stubbed per database id.
//
// The daily run commits these sheets, so the thing worth proving is that their
// content does not change. The script runs against fixed fixtures and every
// sheet it writes is compared with scripts/test/expected/validation/{pt,en}/.
//
// Where the expected sheets came from: these fixtures run through the
// build-validation-sheets.mjs of f2eee6c (the commit before #19 moved its ids
// into notion-sources.json) on 2026-12-12. The d4e9796 version produced the same
// bytes from the same fixtures.
//
// The date stamp. Each sheet has one line, "> <Generated from Notion> · 2026-12-12",
// carrying the day it was built. The stored sheets have YYYY-MM-DD there, and the
// produced ones are given the same before comparing. That replacement must hit
// EXACTLY ONE line per file, so the stamp can't hide other differences.
//
// Nothing regenerates the expected sheets. A mismatch means the output changed:
// if that was meant, the issue that meant it replaces the files and says why.
//
// The script derives its output directory from its own location, so it runs in
// a sandbox: a run in place would rewrite, and prune, the real sheets.
//
// Run: node scripts/test/sheets-equivalence.test.mjs   (also run by check-scripts.yml)
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, existsSync, cpSync } from "node:fs";
import { execSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "");
const EXPECTED = `${REPO}/scripts/test/expected/validation`;
const SB = mkdtempSync(join(tmpdir(), "sheets-equivalence-"));
process.on("exit", () => rmSync(SB, { recursive: true, force: true }));

let fail = 0;
const check = (name, cond, detail) => {
  if (!cond) fail++;
  console.log(`${cond ? "ok  " : "FAIL"}  ${name}${detail !== undefined && !cond ? `  — ${detail}` : ""}`);
};

const title = (s) => ({ type: "title", title: s ? [{ plain_text: s }] : [] });
const rtxt  = (s) => ({ type: "rich_text", rich_text: s ? [{ plain_text: s }] : [] });
const sel   = (s) => ({ type: "select", select: s ? { name: s } : null });
const rel   = (...ids) => ({ type: "relation", relation: ids.map((id) => ({ id })) });
const fml   = (v) => ({ type: "formula", formula: { type: "string", string: v } });

const IDS = {
  circles: "2de36f74-3758-81bf-83c8-c9c69b114bc4",
  people:  "b981cd95-342b-4eb5-afa8-f38ac85c6c15",
  roles:   "2de36f74-3758-8138-b40c-d2bbdb243419",
};
const C1 = "c1", C2 = "c2", R1 = "r1", R2 = "r2", R3 = "r3", P1 = "p1", P2 = "p2";

// Shaped to light up as many flags as possible: a seat the circle does not point
// back at, a seat pointing at two roles, a role in two circles, a legacy/computed
// mismatch, a role with no purpose, and a holder who is not a listed member.
const circles = [
  { id: C1, properties: { Name: title("Anchor Circle"), Purpose: rtxt("Hold the whole"),
      "Super-circle": rel(), "Circle Members": rel(P1),
      "Circle Lead": rel(R1, R3), Facilitator: rel(), Secretary: rel(), "Circle Rep": rel() } },
  { id: C2, properties: { Name: title("Farm Ops"), Purpose: rtxt(""), "Super-circle": rel(C1),
      "Circle Members": rel(P1), "Circle Lead": rel(), Facilitator: rel(), Secretary: rel(),
      "Circle Rep": rel() } },
];
const roles = [
  { id: R1, properties: { Name: title("circleLead: Anchor"), "Role Type": sel("Circle Lead"),
      Purpose: rtxt("Lead"), Circle: rel(C1), "Status (Legacy)": sel("Active"),
      "Role Status": fml("Vacant"), "Energized By": rel(), People: rel() } },
  { id: R2, properties: { Name: title("Secretary"), "Role Type": sel("Secretary"), Purpose: rtxt(""),
      Circle: rel(C1, C2), "Status (Legacy)": sel("Active"), "Role Status": fml("Filled"),
      "Energized By": rel(P2), People: rel() } },
  { id: R3, properties: { Name: title("Compost Steward"), "Role Type": sel(null), Purpose: rtxt("Compost"),
      Circle: rel(C2), "Status (Legacy)": sel(null), "Role Status": fml("Filled"),
      "Energized By": rel(P1), People: rel(P2) } },
];
const people = [
  { id: P1, properties: { Name: title("Ana Silva") } },
  { id: P2, properties: { Name: title("Bruno Costa") } },
];

const tables = { [IDS.circles]: circles, [IDS.people]: people, [IDS.roles]: roles };
globalThis.fetch = async (url) => {
  const id = String(url).match(/databases\/([^/]+)\/query/)?.[1];
  if (!id || !(id in tables)) return { ok: false, status: 404, text: async () => `no fixture for ${id}` };
  return { ok: true, status: 200, json: async () => ({ results: tables[id], has_more: false, next_cursor: null }) };
};

process.env.NOTION_API_KEY = "fake-orgdev-key";

// ── one sandbox, holding the script as it is in this tree ──────────────────
const root = `${SB}/run`;
mkdirSync(`${root}/scripts`, { recursive: true });
mkdirSync(`${root}/docs/generated/validation/pt`, { recursive: true });
mkdirSync(`${root}/docs/generated/validation/en`, { recursive: true });
cpSync(`${REPO}/scripts/build-validation-sheets.mjs`, `${root}/scripts/build-validation-sheets.mjs`);
// the hand-written README that must survive the prune pass
writeFileSync(`${root}/docs/generated/validation/README.md`, "# Validation sheets\n");
cpSync(`${REPO}/notion-sources.json`, `${root}/notion-sources.json`);

await import(`file://${root}/scripts/build-validation-sheets.mjs`);

// ── compare every sheet with the expected one ──────────────────────────────
const STAMP = /^(> .* · )\d{4}-\d{2}-\d{2}$/gm;
const listing = (base) => {
  const out = {};
  for (const lang of ["pt", "en"]) {
    for (const f of readdirSync(`${base}/${lang}`).sort()) {
      out[`${lang}/${f}`] = readFileSync(`${base}/${lang}/${f}`, "utf8");
    }
  }
  return out;
};
const expected = listing(EXPECTED);
const raw = listing(`${root}/docs/generated/validation`);

const stampCounts = Object.entries(raw).map(([k, v]) => [k, (v.match(STAMP) || []).length]);
check("exactly one date stamp in every produced sheet", stampCounts.every(([, n]) => n === 1),
  stampCounts.filter(([, n]) => n !== 1).map(([k, n]) => `${k}: ${n}`).join(", "));
const got = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v.replace(STAMP, "$1YYYY-MM-DD")]));

check("the fixture actually produced sheets", Object.keys(got).length === 4, Object.keys(got).join(","));
check("the same set of files as expected/validation",
  JSON.stringify(Object.keys(got)) === JSON.stringify(Object.keys(expected)),
  `${Object.keys(got)} vs ${Object.keys(expected)}`);

const differing = Object.keys(expected).filter((k) => got[k] !== expected[k]);
check("EVERY SHEET IS BYTE-IDENTICAL to expected/validation (date aside)", differing.length === 0,
  differing.join(", "));

// the sheets are only worth comparing if they contain the governance content
const sample = got["en/anchor-circle.md"] || "";
check("the sheets carry the flags the comparison is meant to cover",
  /To check in this meeting/.test(sample) && /NO RECORD/.test(sample) &&
  /points at 2 roles/.test(sample) && /more than one circle/.test(sample),
  JSON.stringify(sample.slice(0, 80)));
check("the hand-written README survived the prune pass",
  existsSync(`${root}/docs/generated/validation/README.md`));

// nothing in the real repo moved
const dirty = execSync(`git -C "${REPO}" status --porcelain docs/generated graph.json`, { encoding: "utf8" }).trim();
check("the real sheets and graph.json were never touched", dirty === "", dirty);

console.log(`\n${fail === 0 ? "all checks passed" : `${fail} CHECK(S) FAILED`}`);
process.exit(fail ? 1 : 0);
