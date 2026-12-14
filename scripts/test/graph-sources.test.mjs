// Offline guard for scripts/build-graph.mjs, the map's generator. Issue #19.
// No Notion key and no network: fetch is stubbed per database id.
//
//   A. The ORGDEV path's output does not change. The live map is built from the
//      frozen original workspace until the switch on #19, so its output from
//      fixed fixtures must stay byte-identical to scripts/test/expected/orgdev-graph.json.
//   B. The VDL reader maps the fields issue #19 specifies.
//   C. The sanity check EXTRACTED FROM preview-graph-vdl.yml rejects the graphs
//      it is supposed to reject, so what is tested is the text that ships.
//
// Where expected/orgdev-graph.json came from: these fixtures run through
// build-graph.mjs as it stood at f2eee6c, the commit before the two-workspace
// rewrite (d4e9796), on 2026-12-12. The rewrite produced the same bytes from the
// same fixtures, and the Planner had already confirmed the same against the live
// workspace (#19, 2026-12-11).
//
// Nothing regenerates that file. The orgdev workspace is frozen, so a mismatch
// here means the old path regressed: fix the builder, don't overwrite the
// expected file. A deliberate change to the old path would be its own issue,
// and that issue would replace the file and say why.
//
// The fixtures deliberately carry the awkward cases: a template row whose skip
// leaves a gap in the circle-N ids, a three-level depth walk, a role in two
// circles, merged canonical/legacy person relations, a member edge that must
// appear and one that must not, and a paginated response.
//
// Run: node scripts/test/graph-sources.test.mjs   (also run by check-scripts.yml)
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "");
const EXPECTED = `${REPO}/scripts/test/expected/orgdev-graph.json`;
const SB = mkdtempSync(join(tmpdir(), "graph-sources-"));
process.on("exit", () => rmSync(SB, { recursive: true, force: true }));

// The builder adds a "Sources read" table to the run summary when GitHub Actions
// provides one. CI provides one to this test too, so it is pointed at a sandbox
// file here: otherwise fixture totals would land in the real run summary.
const BUILD_SUMMARY = `${SB}/build-summary.md`;
process.env.GITHUB_STEP_SUMMARY = BUILD_SUMMARY;

let fail = 0;
const check = (name, cond, detail) => {
  if (!cond) fail++;
  console.log(`${cond ? "ok  " : "FAIL"}  ${name}${detail !== undefined && !cond ? `  — ${detail}` : ""}`);
};

// ── Notion property builders ────────────────────────────────────────────────
const title = (s) => ({ type: "title", title: s ? [{ plain_text: s }] : [] });
const rtxt  = (s) => ({ type: "rich_text", rich_text: s ? [{ plain_text: s }] : [] });
const sel   = (s) => ({ type: "select", select: s ? { name: s } : null });
const rel   = (...ids) => ({ type: "relation", relation: ids.map((id) => ({ id })) });
const dt    = (d) => ({ type: "date", date: d ? { start: d } : null });

// ── fixtures: the OLD workspace ─────────────────────────────────────────────
const OLD = {
  circles: "2de36f74-3758-81bf-83c8-c9c69b114bc4",
  people:  "b981cd95-342b-4eb5-afa8-f38ac85c6c15",
  roles:   "2de36f74-3758-8138-b40c-d2bbdb243419",
};
const C1 = "c1-aaaa", C2 = "c2-bbbb", CT = "ct-tttt", C4 = "c4-dddd";
const R1 = "r1-aaaa", R2 = "r2-bbbb", R3 = "r3-cccc", R4 = "r4-dddd";
const P1 = "p1-aaaa", P2 = "p2-bbbb", P3 = "p3-cccc";

const oldCircles = [
  { id: C1, properties: { Name: title("Anchor Circle"), Purpose: rtxt("Hold the whole"),
      Status: sel("Active"), "Super-circle": rel(), "Circle Lead": rel(R1), "Circle Rep": rel() } },
  // template row: skipped, and the skip must leave a GAP in the circle-N ids
  { id: CT, properties: { Name: title("Circle [Name]"), Purpose: rtxt(""), Status: sel(null),
      "Super-circle": rel(), "Circle Lead": rel(), "Circle Rep": rel() } },
  { id: C2, properties: { Name: title("Farm Ops"), Purpose: rtxt(""), Status: sel(null),
      "Super-circle": rel(C1), "Circle Lead": rel(), "Circle Rep": rel() } },
  // two levels down, so the depth walk has something to walk
  { id: C4, properties: { Name: title("Casa Ops"), Purpose: rtxt("The house"), Status: sel("Active"),
      "Super-circle": rel(C2), "Circle Lead": rel(), "Circle Rep": rel() } },
];
const oldRoles = [
  { id: R1, properties: { Name: title("circleLead: Farm Ops"), "Role Type": sel("Circle Lead"),
      Purpose: rtxt("Lead it"), Domains: rel("d1"), Accountabilities: rel("a1", "a2"),
      Circle: rel(C2), "Status (Legacy)": sel("Active"), "Ratified On": dt("2026-01-05"),
      "Review Date": dt(null) } },
  { id: R2, properties: { Name: title(""), "Role Type": sel(null), Purpose: rtxt(""), Domains: rel(),
      Accountabilities: rel(), Circle: rel(C2), "Status (Legacy)": sel(null),
      "Ratified On": dt(null), "Review Date": dt(null) } },        // no name: skipped, gap in role ids
  { id: R3, properties: { Name: title("Compost Steward"), "Role Type": sel(null), Purpose: rtxt(""),
      Domains: rel(), Accountabilities: rel(), Circle: rel(C4), "Status (Legacy)": sel(null),
      "Ratified On": dt(null), "Review Date": dt("2027-03-01") } },
  // two circles on one role: two holds edges
  { id: R4, properties: { Name: title("Secretary"), "Role Type": sel("Secretary"), Purpose: rtxt("Records"),
      Domains: rel(), Accountabilities: rel("a1"), Circle: rel(C2, C1),
      "Status (Legacy)": sel("Active"), "Ratified On": dt(null), "Review Date": dt(null) } },
];
const oldPeople = [
  // canonical AND legacy relation, which must merge
  { id: P1, properties: { "First Name": title("Ana"), Name: rtxt("Ana Silva"),
      "Person Status": sel("Active"), "Circle Memberships": rel(C2),
      "Energizes Roles": rel(R1), Roles: rel(R4) } },
  // member of a circle with no role in it: the member edge must appear
  { id: P2, properties: { "First Name": title(""), Name: rtxt("Bruno Costa"),
      "Person Status": sel(null), "Circle Memberships": rel(C1),
      "Energizes Roles": rel(), Roles: rel() } },
  // member via a role: the member edge must NOT appear
  { id: P3, properties: { "First Name": title("Cátia"), Name: rtxt("Cátia Lopes"),
      "Person Status": sel("Active"), "Circle Memberships": rel(C4),
      "Energizes Roles": rel(R3), Roles: rel() } },
];

// ── fixtures: the NEW workspace ─────────────────────────────────────────────
const NEW = JSON.parse(readFileSync(`${REPO}/notion-sources.json`, "utf8")).sources.vdl;
const VC1 = "vc1-ops", VC2 = "vc2-casa", VC3 = "vc3-farm", VC0 = "vc0-blank";
const VP1 = "vp1", VP2 = "vp2", VP3 = "vp3";

// VC2 is Inherited (status carried, still drawn). VC4 is Retired: left out, and
// the Active circle under it (VC5) and the role sitting only in it (vr5) must
// each be named in a warning, since the edge code drops their links silently.
const VC4 = "vc4-oldbarn", VC5 = "vc5-barntools";
const circle = (id, name, status, ...parents) => ({ id, properties: {
  Circle: title(name), Purpose: rtxt(""), "Parent circle": rel(...parents), "Review status": sel(status) } });
const newCircles = [
  circle(VC1, "VdL Operations", null),
  circle(VC2, "CasaOps", "Inherited — to review", VC1),
  circle(VC3, "FarmOps", "Active", VC1),
  circle(VC0, "", null),                                                        // skipped: no name
  circle(VC4, "Old Barn", "Retired", VC1),
  circle(VC5, "Barn Tools", "Active", VC4),
];
const newPeople = [
  { id: VP1, properties: { Name: title("Ana Silva") } },
  { id: VP2, properties: { Name: title("Bruno Costa") } },
  { id: VP3, properties: { Name: title("Cátia Lopes") } },
];
const newRolesOps = [
  { id: "vr1", properties: { Role: title("circleLead: Ops"), "Role type": sel("Circle Lead"),
      Purpose: rtxt("Lead"), "Review date": dt("2027-01-01"), Circle: rel(VC1),
      "Filled by": rel(VP1), Accountabilities: rtxt("- one\n- two\n\n   \n- three"),
      "Review status": sel(null) } },
  { id: "vr2", properties: { Role: title("Old thing"), "Role type": sel("Defined Role"),
      Purpose: rtxt(""), "Review date": dt(null), Circle: rel(VC1), "Filled by": rel(VP3),
      Accountabilities: rtxt("x"), "Review status": sel("Retired") } },                        // left out
  // a core role ratified by an Election alone (#20)
  { id: "vr6", properties: { Role: title("Secretary: Ops"), "Role type": sel("Secretary"),
      Purpose: rtxt(""), "Review date": dt(null), Circle: rel(VC1), "Filled by": rel(VP2),
      Accountabilities: rtxt(""), "Review status": sel("Active") } },
];
const newRolesCasa = [
  // Circle relation EMPTY: must fall back to this table's circle
  { id: "vr3", properties: { Role: title("Housekeeping"), "Role type": sel(null), Purpose: rtxt("Clean"),
      "Review date": dt(null), Circle: rel(), "Filled by": rel(VP2), Accountabilities: rtxt(""),
      "Review status": sel("Inherited — to review") } },
];
const newRolesFarm = [
  { id: "vr4", properties: { Role: title("Compost"), "Role type": sel(null), Purpose: rtxt(""),
      "Review date": dt(null), Circle: rel(VC3), "Filled by": rel(),
      Accountabilities: rtxt("a\nb"), "Review status": sel("Active") } },                      // vacant
  { id: "vr5", properties: { Role: title("Barn keeper"), "Role type": sel(null), Purpose: rtxt(""),
      "Review date": dt(null), Circle: rel(VC4), "Filled by": rel(),
      Accountabilities: rtxt(""), "Review status": sel("Active") } },     // only in a Retired circle; vacant
  // an ordinary role named only by an Election: stays unratified (#20)
  { id: "vr7", properties: { Role: title("Seed library"), "Role type": sel("Defined Role"), Purpose: rtxt(""),
      "Review date": dt(null), Circle: rel(VC3), "Filled by": rel(VP3),
      Accountabilities: rtxt(""), "Review status": sel("Active") } },
];

// Decision Logs. vr1 (Active, Circle Lead) has two Governance Changes, the later
// one carrying a time, and an even later Election, which wins because the role is
// core (#20). vr6 (Secretary) has only an Election: ratified. vr7 (Defined Role)
// has only an Election: unratified, and the row is skipped. vr3 is Inherited: a
// Governance Change names it, and it must stay unratified. vr4 (FarmOps) is
// ratified from CasaOps' log, because rows join by page id, not by circle.
// FarmOps' log calls its date "Date" — a wrong name must warn, and its row
// must not count, rather than quietly reading as blank.
const decision = (type, date, ...roles) => ({
  id: `d-${type}-${date}-${roles.join("")}`,
  properties: { Type: sel(type), "Date decided": dt(date), Role: rel(...roles), Name: title("x") },
});
const newLogOps = [
  decision("Governance Change", "2026-03-01", "vr1"),
  decision("Governance Change", "2026-05-10T09:30:00.000+01:00", "vr1"),
  decision("Election", "2026-09-01", "vr1"),
  decision("Governance Change", "2026-02-02"),                                   // a policy: no Role
  decision("Election", "2026-08-08", "vr6"),
  decision("Election", "2026-08-09", "vr7"),
];
const newLogCasa = [
  decision("Governance Change", "2026-04-04", "vr3"),
  decision("Governance Change", "2026-06-06", "vr4"),
  decision("Interpretation", "2026-07-07", "vr4"),
];
// Domains. vr1 has an Active and an Inherited domain (both count) and a Retired
// one (doesn't); one VdL Operations domain has no Role, so it is the circle's own.
// vr4 (FarmOps) gets a domain from CasaOps' table, joined by page id. FarmOps'
// own table is empty, which can't be checked for properties and must not warn.
const domain = (name, status, ...roles) => ({
  id: `dom-${name}`,
  properties: { Name: title(name), Description: rtxt(""), Role: rel(...roles), "Review status": sel(status) },
});
const newDomainsOps = [
  domain("Ops budget", "Active", "vr1"),
  domain("Ops calendar", "Inherited — to review", "vr1"),
  domain("Old shed", "Retired", "vr1"),
  domain("The land", "Active"),
];
const newDomainsCasa = [domain("Compost bays", "Active", "vr4")];
const newDomainsFarm = [];

// Accountabilities. vr1 has two counting rows and a Retired one, AND three text
// lines: the table must win (2), never the sum (5). vr4 has no rows, so its two
// text lines are the fallback. vr3 has neither: 0. FarmOps' row has no Role.
const accountability = (name, status, ...roles) => ({
  id: `acc-${name}`,
  properties: { Name: title(name), Description: rtxt(""), Role: rel(...roles), "Review status": sel(status) },
});
const newAccountabilitiesOps = [
  accountability("Set priorities", "Active", "vr1"),
  accountability("Assign roles", "Inherited — to review", "vr1"),
  accountability("Book the van", "Retired", "vr1"),
];
const newAccountabilitiesCasa = [];
const newAccountabilitiesFarm = [accountability("Keep the farm", "Active")];

const newLogFarm = [
  { id: "d-farm", properties: { Type: sel("Governance Change"), Date: dt("2027-01-01"),
      Role: rel("vr4"), Name: title("x") } },
];

// ── the fetch stub ──────────────────────────────────────────────────────────
// Keyed by database id. The roles table is served in TWO pages so the cursor
// loop is exercised by both readers rather than skipped.
function makeFetch(tables, paginate) {
  const seen = new Map();
  return async (url, opts) => {
    const id = String(url).match(/databases\/([^/]+)\/query/)?.[1];
    if (!id || !(id in tables)) {
      return { ok: false, status: 404, text: async () => `no fixture for ${id}` };
    }
    const rows = tables[id];
    if (paginate === id) {
      const body = JSON.parse(opts.body);
      const page = body.start_cursor ? 1 : 0;
      seen.set(id, (seen.get(id) || 0) + 1);
      const first = rows.slice(0, 2), rest = rows.slice(2);
      return page === 0
        ? { ok: true, status: 200, json: async () => ({ results: first, has_more: rest.length > 0, next_cursor: "CUR" }) }
        : { ok: true, status: 200, json: async () => ({ results: rest, has_more: false, next_cursor: null }) };
    }
    return { ok: true, status: 200, json: async () => ({ results: rows, has_more: false, next_cursor: null }) };
  };
}

// ════════════════════════════════════════════════ A. the orgdev path is unchanged
const oldTables = { [OLD.circles]: oldCircles, [OLD.people]: oldPeople, [OLD.roles]: oldRoles };
globalThis.fetch = makeFetch(oldTables, OLD.roles);

// Named, not left to the default: since the switch on #19 the default is vdl,
// and the old path is only reached by asking for it.
const SOURCES = JSON.parse(readFileSync(`${REPO}/notion-sources.json`, "utf8"));
check("the default source is vdl (the switch on #19); orgdev is still defined",
  SOURCES.default === "vdl" && SOURCES.sources?.orgdev?.schema === "orgdev", `default=${SOURCES.default}`);

process.env.NOTION_API_KEY = "fake-orgdev-key";
process.env.MAP_SOURCE = "orgdev";
process.env.GRAPH_OUT = `${SB}/orgdev.json`;
process.argv = [process.argv[0], "test"];
await import(`file://${REPO}/scripts/build-graph.mjs?case=orgdev`);

const expectedJson = readFileSync(EXPECTED, "utf8");
const orgdevJson = readFileSync(`${SB}/orgdev.json`, "utf8");
check("THE ORGDEV PATH IS BYTE-IDENTICAL to expected/orgdev-graph.json", orgdevJson === expectedJson,
  (() => {
    const a = expectedJson.split("\n"), b = orgdevJson.split("\n");
    const i = a.findIndex((line, n) => line !== b[n]);
    const at = i === -1 ? a.length : i;
    return `first difference at line ${at + 1}: expected ${JSON.stringify(a[at])}, got ${JSON.stringify(b[at])}`;
  })());

// and it is not identical by being empty
const og = JSON.parse(orgdevJson);
check("the fixture actually exercised the orgdev reader",
  og.meta.circleCount === 3 && og.meta.roleCount === 3 && og.meta.personCount === 3 && og.edges.length > 5,
  JSON.stringify(og.meta));
check("template row skipped, leaving a gap in the circle ids",
  og.nodes.filter((n) => n.nodeType === "circle").map((n) => n.id).join(",") === "circle-0,circle-2,circle-3",
  og.nodes.filter((n) => n.nodeType === "circle").map((n) => n.id).join(","));
check("the depth walk reached level 2",
  og.nodes.find((n) => n.name === "Casa Ops")?.level === 2,
  String(og.nodes.find((n) => n.name === "Casa Ops")?.level));
check("merged person relations produced both energizes edges",
  og.edges.filter((e) => e.type === "energizes" && e.source === "person-0").length === 2);
check("member edge appears only where no role carries it",
  og.edges.filter((e) => e.type === "member").length === 1 &&
  og.edges.find((e) => e.type === "member").source === "person-1");
check("the orgdev reader writes nothing to the run summary", !existsSync(BUILD_SUMMARY));

// ════════════════════════════════════════════════ B. the new reader
const newTables = {
  [NEW.circles]: newCircles,
  [NEW.people]: newPeople,
  [NEW.roles[0].id]: newRolesOps,
  [NEW.roles[1].id]: newRolesCasa,
  [NEW.roles[2].id]: newRolesFarm,
  [NEW.decisionLogs[0].id]: newLogOps,
  [NEW.decisionLogs[1].id]: newLogCasa,
  [NEW.decisionLogs[2].id]: newLogFarm,
  [NEW.domains[0].id]: newDomainsOps,
  [NEW.domains[1].id]: newDomainsCasa,
  [NEW.domains[2].id]: newDomainsFarm,
  [NEW.accountabilities[0].id]: newAccountabilitiesOps,
  [NEW.accountabilities[1].id]: newAccountabilitiesCasa,
  [NEW.accountabilities[2].id]: newAccountabilitiesFarm,
};
globalThis.fetch = makeFetch(newTables, NEW.roles[0].id);
process.env.NOTION_API_KEY_VDL = "fake-vdl-key";
process.env.MAP_SOURCE = "vdl";
process.env.GRAPH_OUT = `${SB}/new-vdl.json`;

// the builder's stderr, kept so its warnings can be checked
const stderr = [];
const consoleError = console.error;
console.error = (...a) => { stderr.push(a.join(" ")); consoleError(...a); };
await import(`file://${REPO}/scripts/build-graph.mjs?case=vdl`);
console.error = consoleError;

const g = JSON.parse(readFileSync(`${SB}/new-vdl.json`, "utf8"));
const byName = (n) => g.nodes.find((x) => x.fullName === n || x.name === n);
const kinds = new Set(g.edges.map((e) => e.type));

check("counts: 4 circles (one Retired left out), 6 roles (one Retired left out), 3 people",
  g.meta.circleCount === 4 && g.meta.roleCount === 6 && g.meta.personCount === 3,
  JSON.stringify(g.meta));
check("the blank-titled circle row was skipped", !g.nodes.some((n) => n.nodeType === "circle" && !n.name));
check("Retired role is absent", !g.nodes.some((n) => n.fullName === "Old thing"));
check("Retired circle is absent", !g.nodes.some((n) => n.name === "Old Barn"));
check("Parent circle became subcircle edges (2; none to the Retired circle)",
  g.edges.filter((e) => e.type === "subcircle").length === 2);

// status carries Review status, on circles and on roles
const circleNamed = (n) => g.nodes.find((x) => x.nodeType === "circle" && x.name === n);
check("circle status: Inherited carried", circleNamed("CasaOps")?.status === "Inherited — to review",
  String(circleNamed("CasaOps")?.status));
check("circle status: empty defaults to Active", circleNamed("VdL Operations")?.status === "Active");
check("role status: Inherited carried", byName("Housekeeping")?.status === "Inherited — to review",
  String(byName("Housekeeping")?.status));
check("role status: Active carried, and empty defaults to Active",
  byName("Compost")?.status === "Active" && byName("circleLead: Ops")?.status === "Active");

// what the Retired circle leaves hanging is named, not silently cut loose
check("a role sitting only in a Retired circle is named in a warning, and drawn unattached",
  stderr.some((l) => l.includes('warning: Role "Barn keeper" sits only in retired circle "Old Barn"')) &&
  !g.edges.some((e) => e.type === "holds" && e.source === byName("Barn keeper")?.id));
check("a circle whose parent is Retired is named in a warning",
  stderr.some((l) => l.includes('warning: Circle "Barn Tools" has retired parent "Old Barn"')));
check("the count of retired circles is reported", stderr.includes("left out 1 retired circle(s)"));
check("holds and energizes are both present", kinds.has("holds") && kinds.has("energizes"),
  [...kinds].join(","));
check("energizes came from the ROLE side (4 edges, incl. CasaOps)",
  g.edges.filter((e) => e.type === "energizes").length === 4,
  String(g.edges.filter((e) => e.type === "energizes").length));
check("no member edges: this workspace records no circle membership",
  g.edges.filter((e) => e.type === "member").length === 0);
check("accountabilityCount: the table wins over the text, never the sum; Retired left out",
  byName("circleLead: Ops")?.accountabilityCount === 2, String(byName("circleLead: Ops")?.accountabilityCount));
check("accountabilityCount: no table rows falls back to the text's non-empty lines",
  byName("Compost")?.accountabilityCount === 2, String(byName("Compost")?.accountabilityCount));
check("accountabilityCount: neither reads 0", byName("Housekeeping")?.accountabilityCount === 0);
check("the text fallback is counted and reported",
  stderr.some((l) => /^1 role\(s\) have no rows in an Accountabilities table/.test(l)));
check("domainCount: Active and Inherited count, Retired and circle-level don't",
  byName("circleLead: Ops")?.domainCount === 2, String(byName("circleLead: Ops")?.domainCount));
check("domainCount: joined by page id across circles", byName("Compost")?.domainCount === 1,
  String(byName("Compost")?.domainCount));
check("domainCount: a role no domain links to reads 0", byName("Housekeeping")?.domainCount === 0);
check("core role renamed to its type, fullName kept",
  byName("circleLead: Ops")?.name === "Circle Lead" && byName("circleLead: Ops")?.core === true);
check("missing Role type defaults to Defined Role, not core",
  byName("Housekeeping")?.roleType === "Defined Role" && byName("Housekeeping")?.core === false);
check("Review date mapped", byName("circleLead: Ops")?.reviewDate === "2027-01-01");
check("ratifiedOn, core role: a newer Election beats an older Governance Change (#20)",
  byName("circleLead: Ops")?.ratifiedOn === "2026-09-01", String(byName("circleLead: Ops")?.ratifiedOn));
check("ratifiedOn, core role: an Election alone ratifies (#20)",
  byName("Secretary: Ops")?.ratifiedOn === "2026-08-08", String(byName("Secretary: Ops")?.ratifiedOn));
check("ratifiedOn, ordinary role: an Election alone leaves it blank (#20)",
  byName("Seed library")?.ratifiedOn === "", String(byName("Seed library")?.ratifiedOn));
check("ratifiedOn: an Inherited role stays blank even when a Governance Change names it",
  byName("Housekeeping")?.ratifiedOn === "", String(byName("Housekeeping")?.ratifiedOn));
check("ratifiedOn: joined by page id across circles; an Interpretation and a wrongly named date don't count",
  byName("Compost")?.ratifiedOn === "2026-06-06", String(byName("Compost")?.ratifiedOn));
check("a role nobody fills is vacant", byName("Compost")?.vacant === true && g.meta.vacantRoleCount === 2,
  String(g.meta.vacantRoleCount));
check("unratifiedRoleCount counts filled-but-unratified only (Housekeeping, Seed library)",
  g.meta.unratifiedRoleCount === 2,
  String(g.meta.unratifiedRoleCount));

// a property under the wrong name warns instead of reading as blank
check("a Decision Log missing \"Date decided\" is named in a warning",
  stderr.some((l) => l.includes('FarmOps Decision Log has no property "Date decided"')),
  stderr.filter((l) => l.startsWith("warning")).join(" | ") || "no warnings");
check("no false warnings: one missing property, the two Retired-circle cases, nothing else",
  stderr.filter((l) => l.startsWith("warning")).length === 3 &&
  stderr.filter((l) => l.includes("has no property")).length === 1,
  stderr.filter((l) => l.startsWith("warning")).join(" | "));
check("the Inherited role named by a decision is reported",
  stderr.some((l) => /^1 role\(s\) named by a ratifying decision are still "Inherited/.test(l)));

// totals per table, in the run summary
const buildSummary = existsSync(BUILD_SUMMARY) ? readFileSync(BUILD_SUMMARY, "utf8") : "";
check("the run summary has a Sources read table with every table in it",
  buildSummary.includes("## Sources read [vdl]") &&
  ["Circles (Register)", "People (Register)", "VdL Operations Roles", "CasaOps Roles", "FarmOps Roles",
   "VdL Operations Decision Log", "CasaOps Decision Log", "FarmOps Decision Log",
   "VdL Operations Domains", "CasaOps Domains", "FarmOps Domains",
   "VdL Operations Accountabilities", "CasaOps Accountabilities", "FarmOps Accountabilities"]
    .every((t) => buildSummary.includes(`| ${t} |`)),
  JSON.stringify(buildSummary.slice(0, 200)));
check("the totals say what was skipped and why",
  buildSummary.includes("| VdL Operations Decision Log | 6 | 4 | 1 no Role, 1 Election on a non-core role |") &&
  buildSummary.includes("| CasaOps Decision Log | 3 | 2 | 1 not a Governance Change or Election |") &&
  buildSummary.includes("| FarmOps Decision Log | 1 | 0 | 1 no Date decided |") &&
  buildSummary.includes("| VdL Operations Roles | 3 | 2 | 1 Retired |") &&
  buildSummary.includes("| Circles (Register) | 6 | 4 | 1 no name, 1 Retired |") &&
  buildSummary.includes("| VdL Operations Domains | 4 | 2 | 1 Retired, 1 circle-level (no Role) |") &&
  buildSummary.includes("| FarmOps Domains | 0 | 0 | — |") &&
  buildSummary.includes("| VdL Operations Accountabilities | 3 | 2 | 1 Retired |") &&
  buildSummary.includes("| FarmOps Accountabilities | 1 | 0 | 1 circle-level (no Role) |"),
  buildSummary.split("\n").filter((l) => l.startsWith("| ")).join(" / "));
check("the warning is in the run summary too", buildSummary.includes("**Warnings**") &&
  buildSummary.includes('FarmOps Decision Log has no property "Date decided"'));
check("the notes are in the run summary: the text fallback and the decided-but-Inherited role",
  buildSummary.includes("**Notes**") &&
  buildSummary.includes("- 1 role(s) have no rows in an Accountabilities table") &&
  buildSummary.includes('- 1 role(s) named by a ratifying decision are still "Inherited'));

// the fallback: Housekeeping had an EMPTY Circle relation
const casaCircle = g.nodes.find((n) => n.name === "CasaOps");
const houseHolds = g.edges.find((e) => e.type === "holds" && e.source === byName("Housekeeping")?.id);
check("a role with no Circle relation was attributed to its own table's circle",
  houseHolds && houseHolds.target === casaCircle.id,
  JSON.stringify(houseHolds));
check("every role got exactly one holds edge, except the one in a Retired circle",
  g.edges.filter((e) => e.type === "holds").length === 5);

// the live map must not have been touched by any of this
check("the committed graph.json was never written",
  execSync(`git -C ${REPO} status --porcelain graph.json`, { encoding: "utf8" }).trim() === "",
  "graph.json is dirty — a test wrote the live map");

// ════════════════════════════════════════════════ C. the shipped sanity check
const yml = `${REPO}/.github/workflows/preview-graph-vdl.yml`;
const runScript = execSync(
  `ruby -ryaml -e 'y=YAML.load_file("${yml}"); st=y["jobs"]["preview"]["steps"].find{|s| s["name"].to_s.include?("Sanity")}; print st["run"]'`,
  { encoding: "utf8", maxBuffer: 1 << 20 },
);
check("the sanity step was extracted from the workflow that ships",
  runScript.includes("circleCount < 3") && runScript.includes("energizes"),
  JSON.stringify(runScript.slice(0, 120)));

function runSanity(graph) {
  const dir = `${SB}/ci`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/graph.vdl.json`, JSON.stringify(graph, null, 2));
  writeFileSync(`${SB}/sanity.sh`, runScript);
  try {
    execSync(`bash ${SB}/sanity.sh`, {
      encoding: "utf8",
      env: { ...process.env, RUNNER_TEMP: dir, GITHUB_STEP_SUMMARY: `${SB}/summary.md` },
      stdio: "pipe",
    });
    return { pass: true, err: "" };
  } catch (e) {
    return { pass: false, err: String(e.stderr || e.stdout || e.message) };
  }
}

const good = runSanity(g);
check("the real vdl fixture PASSES the shipped sanity check", good.pass, good.err.split("\n").slice(0, 3).join(" | "));
check("the step wrote a summary table", existsSync(`${SB}/summary.md`) &&
  readFileSync(`${SB}/summary.md`, "utf8").includes("| circles | 4 |"));

const twoCircles = structuredClone(g); twoCircles.meta.circleCount = 2;
const r1 = runSanity(twoCircles);
check("2 circles is REJECTED", !r1.pass && /at least 3/.test(r1.err), r1.err.slice(0, 120));

const noRoles = structuredClone(g); noRoles.meta.roleCount = 0;
const r2 = runSanity(noRoles);
check("0 roles is REJECTED", !r2.pass && /no role nodes/.test(r2.err), r2.err.slice(0, 120));

const noEnergize = structuredClone(g);
noEnergize.edges = noEnergize.edges.filter((e) => e.type !== "energizes");
const r3 = runSanity(noEnergize);
check("a graph with no energizes edges is REJECTED", !r3.pass && /holds and energizes/.test(r3.err),
  r3.err.slice(0, 160));

const noHolds = structuredClone(g);
noHolds.edges = noHolds.edges.filter((e) => e.type !== "holds");
const r4 = runSanity(noHolds);
check("a graph with no holds edges is REJECTED", !r4.pass, r4.err.slice(0, 120));

console.log(`\n${fail === 0 ? "all checks passed" : `${fail} CHECK(S) FAILED`}`);
process.exit(fail ? 1 : 0);
