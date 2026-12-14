#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════
// build-graph.mjs — generates graph.json from Notion.
//
// Replaces the Replit proxy (scripts/replit-proxy-DEPRECATED/).
// Same transformation, no server: queries the Circles and People
// databases and writes the graph the map renders.
//
// TWO WORKSPACES, one script. The organisation is migrating from the
// original OrgDev workspace to a new one ("VdL") laid out as a shared
// Governance Register plus one Roles table per circle. Which one is read
// is a matter of configuration, not code: see notion-sources.json.
// Only the READING differs between them — once rows become nodes carrying
// the same intermediate fields, edges, vacancy and meta are derived by the
// same code for both. See issue #19.
//
// Run:  NOTION_API_KEY_VDL=... node scripts/build-graph.mjs          (the default: vdl)
//       NOTION_API_KEY=... node scripts/build-graph.mjs --source=orgdev --out=/tmp/graph.json
// CI:   .github/workflows/refresh-graph.yml       — scheduled, the default source, commits.
//       .github/workflows/preview-graph-vdl.yml   — on demand, --source=vdl, artifact only.
// ═══════════════════════════════════════════════════════════════
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";

const NOTION_API = "https://api.notion.com/v1";
const CONFIG = new URL("../notion-sources.json", import.meta.url).pathname;
const DEFAULT_OUT = new URL("../graph.json", import.meta.url).pathname;

// The elected-and-appointed core. These are drawn always, because a governance
// meeting needs to see them — including, especially, the empty ones. Everything
// else is a Defined Role and appears when its circle is selected.
const CORE_ROLE_TYPES = ["Circle Lead", "Facilitator", "Secretary", "Circle Rep"];

// ─────────────────────────────────────────────── which source, which output
const argOf = (flag) => {
  const hit = process.argv.slice(2).find((a) => a.startsWith(`${flag}=`));
  return hit === undefined ? undefined : hit.slice(flag.length + 1);
};

const config = JSON.parse(readFileSync(CONFIG, "utf8"));
const SOURCE_NAME = argOf("--source") || process.env.MAP_SOURCE || config.default;
const source = (config.sources || {})[SOURCE_NAME];
if (!source) {
  console.error(
    `Unknown source "${SOURCE_NAME}". notion-sources.json defines: ` +
    `${Object.keys(config.sources || {}).join(", ")}.`,
  );
  process.exit(1);
}

// This file exists to be hand-edited — adding a circle is adding a line to it —
// so a typo should say what is wrong rather than surface later as a TypeError on
// a missing property, or as a graph quietly short of one circle's roles.
for (const field of ["keyEnv", "apiVersion", "schema", "circles", "people"]) {
  if (!source[field]) {
    console.error(`Source "${SOURCE_NAME}" in notion-sources.json has no "${field}".`);
    process.exit(1);
  }
}
if (!Array.isArray(source.roles) || source.roles.length === 0 || source.roles.some((t) => !t?.id)) {
  console.error(
    `Source "${SOURCE_NAME}" in notion-sources.json needs a non-empty "roles" list, ` +
    `each entry carrying an "id".`,
  );
  process.exit(1);
}
// Further tables, one list per kind, each optional: a source without one simply
// has no input for the field it feeds, and the reader says so when it runs.
const OPTIONAL_LISTS = ["decisionLogs", "domains", "accountabilities"];
for (const kind of OPTIONAL_LISTS) {
  const list = source[kind];
  if (list !== undefined && (!Array.isArray(list) || list.some((t) => !t?.id))) {
    console.error(
      `Source "${SOURCE_NAME}" in notion-sources.json has a "${kind}" that is not a list ` +
      `of entries each carrying an "id".`,
    );
    process.exit(1);
  }
}

// A preview build must not be able to overwrite the committed map, whether it
// runs in CI or on someone's laptop.
const OUT = argOf("--out") || process.env.GRAPH_OUT || DEFAULT_OUT;

const KEY = process.env[source.keyEnv];
if (!KEY) {
  console.error(`${source.keyEnv} is not set (needed for source "${SOURCE_NAME}").`);
  process.exit(1);
}

async function queryDatabase(databaseId) {
  const results = [];
  let cursor;
  do {
    const body = { page_size: 100 };
    if (cursor) body.start_cursor = cursor;
    const res = await fetch(`${NOTION_API}/databases/${databaseId}/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${KEY}`,
        "Notion-Version": source.apiVersion,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Notion API ${res.status}: ${await res.text()}`);
    const data = await res.json();
    results.push(...data.results);
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return results;
}

const extractText = (p) =>
  !p ? ""
    : p.type === "title" && p.title?.length ? p.title.map((t) => t.plain_text).join("")
    : p.type === "rich_text" && p.rich_text?.length ? p.rich_text.map((t) => t.plain_text).join("")
    : "";

const extractRelationIds = (p) => (!p || p.type !== "relation" ? [] : p.relation.map((r) => r.id));
const extractSelect = (p) => (!p || p.type !== "select" || !p.select ? null : p.select.name);
const extractDate = (p) => (!p || p.type !== "date" || !p.date ? "" : p.date.start);

// ─────────────────────────────────────────────── reader: the OrgDev workspace
// The original layout: one Circles, one People and one Roles database, with the
// circle recorded on the role and mirrored back onto the circle.
async function readOrgdev() {
  const [circlePages, peoplePages, rolePages] = await Promise.all([
    queryDatabase(source.circles),
    queryDatabase(source.people),
    queryDatabase(source.roles[0].id),
  ]);

  const nodes = [];

  circlePages.forEach((page, i) => {
    const props = page.properties;
    const name = extractText(props["Name"]);
    if (name === "Circle [Name]") return;           // template row
    nodes.push({
      id: `circle-${i}`,
      notionId: page.id,
      name,
      purpose: extractText(props["Purpose"]),
      status: extractSelect(props["Status"]) || "Active",
      nodeType: "circle",
      level: extractRelationIds(props["Super-circle"]).length > 0 ? 1 : 0,
      superCircleNotionIds: extractRelationIds(props["Super-circle"]),
      circleLeadRoleNotionIds: extractRelationIds(props["Circle Lead"]),
      circleRepRoleNotionIds: extractRelationIds(props["Circle Rep"]),
    });
  });

  rolePages.forEach((page, i) => {
    const props = page.properties;
    const name = extractText(props["Name"]);
    if (!name) return;
    const roleType = extractSelect(props["Role Type"]) || "Defined Role";
    nodes.push({
      id: `role-${i}`,
      notionId: page.id,
      // Role names carry their circle ("circleLead: Farm Ops"), which is noise
      // once the node sits beside that circle. Core roles show their type.
      name: CORE_ROLE_TYPES.includes(roleType) ? roleType : name,
      fullName: name,
      purpose: extractText(props["Purpose"]),
      nodeType: "role",
      roleType,
      core: CORE_ROLE_TYPES.includes(roleType),
      domainCount: extractRelationIds(props["Domains"]).length,
      accountabilityCount: extractRelationIds(props["Accountabilities"]).length,
      circleNotionIds: extractRelationIds(props["Circle"]),
      status: extractSelect(props["Status (Legacy)"]) || "Active",
      // Blank means "no record of ratification", which is not the same as "not
      // ratified" — and today it is the true state of almost every assignment.
      ratifiedOn: extractDate(props["Ratified On"]),
      reviewDate: extractDate(props["Review Date"]),
    });
  });

  peoplePages.forEach((page, i) => {
    const props = page.properties;
    // "Energizes Roles" is the canonical People↔Roles relation (mirrors
    // "Energized By" on Roles). "Roles" is a legacy relation kept for
    // backward compatibility; merge both so no assignment is missed.
    const canonical = extractRelationIds(props["Energizes Roles"]);
    const legacy = extractRelationIds(props["Roles"]);
    nodes.push({
      id: `person-${i}`,
      notionId: page.id,
      name: extractText(props["First Name"]) || extractText(props["Name"]),
      fullName: extractText(props["Name"]),
      status: extractSelect(props["Person Status"]) || "Active",
      nodeType: "person",
      circleMembershipNotionIds: extractRelationIds(props["Circle Memberships"]),
      roleNotionIds: [...new Set([...canonical, ...legacy])],
    });
  });

  return nodes;
}

// ─────────────────────────────────────────────── reader: the VdL workspace
// The new layout: a Governance Register holding Circles and People, plus one
// page per circle holding that circle's own Roles. Three differences matter.
//
// 1. Roles arrive from SEVERAL databases, one per circle, so the role index
//    runs across all of them rather than per table.
// 2. "Filled by" lives on the role, and is read from there. The People table's
//    "Roles filled" sees only VdL Operations' roles, because the circle pages
//    link one way — so reading from the person side would silently lose every
//    assignment in CasaOps and FarmOps.
// 3. Accountabilities live in each circle's Accountabilities table, counted
//    like Domains (5, below). The role also has an Accountabilities TEXT field,
//    and its non-empty lines are counted only when the tables give the role
//    none. Never the two added: anything typed into the text after the import
//    would then be counted twice (Planner, #19, 2026-12-12).
// 4. Ratification is not a field on the role. It is the latest ratifying
//    decision in any circle's Decision Log whose Role links to the role: a
//    Governance Change, or for a core role also an Election. See
//    latestRatifyingDecision below.
// 5. Domains are rows in each circle's Domains table, not a relation on the
//    role. A row counts for the role its Role relation links to; an empty Role
//    means the domain belongs to the circle itself. See countLinkedRows below.
const countLines = (s) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).length;

// ── what was read, and what was missing ──────────────────────────────────────
// A property read under the wrong name comes back empty, and an empty property
// reads as 0 or blank — which is exactly what a role with nothing recorded looks
// like. So every table is checked for the properties the reader expects, and
// every table's rows are tallied, and both are reported: on stderr always, and in
// the run summary when GitHub Actions provides one.
//
// Notion returns every property in a table's schema on every row, so the first
// row is enough to tell. An empty table can't be checked, and the tally says so.
const sourcesRead = [];
const warnings = [];
const notes = [];         // counts worth seeing that are not faults

function readTable(label, pages, expected) {
  const tally = { label, rows: pages.length, used: 0, skipped: {} };
  if (pages.length > 0) {
    const have = pages[0].properties || {};
    for (const name of expected) {
      if (!(name in have)) {
        warnings.push(`${label} has no property "${name}": everything read from it comes back empty.`);
      }
    }
  }
  sourcesRead.push(tally);
  return tally;
}
const skip = (tally, reason) => { tally.skipped[reason] = (tally.skipped[reason] || 0) + 1; };

function reportSources() {
  for (const n of notes) console.error(n);
  for (const w of warnings) console.error(`warning: ${w}`);
  const describe = (t) => Object.entries(t.skipped).map(([why, n]) => `${n} ${why}`).join(", ") || "—";
  for (const t of sourcesRead) {
    console.error(`  ${t.label}: ${t.rows} row(s), ${t.used} used; skipped: ${describe(t)}`);
  }
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  const lines = [
    `## Sources read [${SOURCE_NAME}]`, "",
    "| table | rows | used | skipped |", "|---|---|---|---|",
    ...sourcesRead.map((t) => `| ${t.label} | ${t.rows} | ${t.used} | ${describe(t)} |`),
    "",
    ...(warnings.length ? ["**Warnings**", "", ...warnings.map((w) => `- ${w}`), ""] : []),
    ...(notes.length ? ["**Notes**", "", ...notes.map((n) => `- ${n}`), ""] : []),
  ];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
}

// ── ratification ─────────────────────────────────────────────────────────────
// A role is ratified by the latest Governance Change that names it: an Election
// decides who fills a role, not what the role is (Planner, #19, 2026-12-12).
//
// Core roles are the exception (Planner, #20, 2026-12-14). Circle Lead, Circle
// Rep, Facilitator and Secretary exist in every circle by the constitution, so
// no Governance Change will ever name them; what makes their holder legitimate
// is an Election (a Circle Lead appointment is logged as one). For these, the
// latest Election or Governance Change counts. Other kinds of decision never do.
//
// Rows are joined to roles by the Role relation's page id, across every circle's
// log, so the circle a log belongs to is a label only. Dates are kept to
// YYYY-MM-DD, as the other workspace stores them, so a row carrying a time can't
// outrank a later date by string comparison.
const GOVERNANCE_CHANGE = "Governance Change";
const ELECTION = "Election";

// ── rows that hang off a role ────────────────────────────────────────────────
// Domains and Accountabilities live in their own tables, one per
// circle, each row linking to a role through Role. This counts, per role page
// id, the rows that link to it, leaving out Retired ones: those are history.
// "Inherited — to review" rows count, because the thing exists, only its
// review is outstanding. An empty Role belongs to the circle, so to no role.
function countLinkedRows(tables, kind) {
  const counts = new Map();
  for (const t of tables) {
    const tally = readTable(`${t.circle} ${kind}`, t.pages, ["Role", "Review status"]);
    for (const page of t.pages) {
      const p = page.properties;
      if (extractSelect(p["Review status"]) === "Retired") { skip(tally, "Retired"); continue; }
      const roleIds = extractRelationIds(p["Role"]);
      if (roleIds.length === 0) { skip(tally, "circle-level (no Role)"); continue; }
      tally.used++;
      for (const id of roleIds) counts.set(id, (counts.get(id) || 0) + 1);
    }
  }
  return counts;
}

// roleTypeById: role page id -> Role type. A role it doesn't know is not core.
function latestRatifyingDecision(logTables, roleTypeById) {
  const latest = new Map();
  for (const t of logTables) {
    const tally = readTable(`${t.circle} Decision Log`, t.pages, ["Role", "Date decided", "Type"]);
    for (const page of t.pages) {
      const p = page.properties;
      const type = extractSelect(p["Type"]);
      if (type !== GOVERNANCE_CHANGE && type !== ELECTION) {
        skip(tally, "not a Governance Change or Election"); continue;
      }
      const date = extractDate(p["Date decided"]).slice(0, 10);
      if (!date) { skip(tally, "no Date decided"); continue; }
      let roleIds = extractRelationIds(p["Role"]);
      if (roleIds.length === 0) { skip(tally, "no Role"); continue; }
      if (type === ELECTION) {
        roleIds = roleIds.filter((id) => CORE_ROLE_TYPES.includes(roleTypeById.get(id)));
        if (roleIds.length === 0) { skip(tally, "Election on a non-core role"); continue; }
      }
      tally.used++;
      for (const id of roleIds) {
        if (!latest.has(id) || date > latest.get(id)) latest.set(id, date);
      }
    }
  }
  return latest;
}

async function readVdl() {
  const readList = (list) =>
    Promise.all((list || []).map(async (t) => ({ circle: t.circle, pages: await queryDatabase(t.id) })));
  const [circlePages, peoplePages, roleTables, decisionLogTables, domainTables, accountabilityTables] =
    await Promise.all([
      queryDatabase(source.circles),
      queryDatabase(source.people),
      readList(source.roles),
      readList(source.decisionLogs),
      readList(source.domains),
      readList(source.accountabilities),
    ]);

  if (!source.decisionLogs) {
    warnings.push(`No "decisionLogs" in notion-sources.json: every role reads as unratified.`);
  }
  // The ratification rule depends on a role's type, so the types are looked up
  // first. No tally here: the roles are tallied once, where they are read below.
  const roleTypeById = new Map();
  for (const t of roleTables) {
    for (const page of t.pages) {
      roleTypeById.set(page.id, extractSelect(page.properties["Role type"]) || "Defined Role");
    }
  }
  const ratifiedByRole = latestRatifyingDecision(decisionLogTables, roleTypeById);
  if (!source.domains) {
    warnings.push(`No "domains" in notion-sources.json: every role reads 0 domains.`);
  }
  const domainsByRole = countLinkedRows(domainTables, "Domains");
  if (!source.accountabilities) {
    warnings.push(`No "accountabilities" in notion-sources.json: roles are counted from their text field only.`);
  }
  const accountabilitiesByRole = countLinkedRows(accountabilityTables, "Accountabilities");

  const nodes = [];
  const circleIdByName = new Map();

  // Retired circles are left out, like Retired roles, but remembered: anything
  // still pointing at one is reported below rather than silently cut loose.
  const retiredCircleNames = new Map();             // page id -> name

  const circleTally = readTable("Circles (Register)", circlePages, ["Circle", "Parent circle", "Review status"]);
  circlePages.forEach((page, i) => {
    const props = page.properties;
    const name = extractText(props["Circle"]);
    if (!name) { skip(circleTally, "no name"); return; }
    // Indexed even when Retired, so a role falling back to a retired circle's
    // table is caught by the orphan check below instead of losing its circle.
    circleIdByName.set(name.trim().toLowerCase(), page.id);
    const reviewStatus = extractSelect(props["Review status"]) || "Active";
    if (reviewStatus === "Retired") {
      skip(circleTally, "Retired");
      retiredCircleNames.set(page.id, name);
      return;
    }
    circleTally.used++;
    nodes.push({
      id: `circle-${i}`,
      notionId: page.id,
      name,
      purpose: extractText(props["Purpose"]),
      // Carried as is: the renderer already shows status in the detail panel and
      // offers it under Colour by, for circles as for roles. See issue #19.
      status: reviewStatus,
      nodeType: "circle",
      level: 0,                                     // assigned properly by assignLevels
      superCircleNotionIds: extractRelationIds(props["Parent circle"]),
    });
  });

  // role -> the people energizing it, inverted below into per-person lists so
  // the shared edge code sees the same shape it sees for the other workspace.
  const rolesByPerson = new Map();
  let roleIndex = 0;
  let attributedByTable = 0;
  let retired = 0;
  let decidedButInherited = 0;
  let accountabilityFallbacks = 0;

  for (const table of roleTables) {
    const tally = readTable(`${table.circle} Roles`, table.pages,
      ["Role", "Circle", "Filled by", "Role type", "Review status"]);
    for (const page of table.pages) {
      const props = page.properties;
      const name = extractText(props["Role"]);
      if (!name) { skip(tally, "no name"); continue; }

      // Retired roles are left out entirely: they are history, not structure.
      const reviewStatus = extractSelect(props["Review status"]) || "Active";
      if (reviewStatus === "Retired") { retired++; skip(tally, "Retired"); continue; }
      tally.used++;

      // Only an Active role takes a ratification date. "Inherited — to review" is
      // drawn as unratified even when a decision names it: that is what the
      // status says, and a blank ratifiedOn is how the renderer already draws it.
      const decided = ratifiedByRole.get(page.id) || "";
      if (decided && reviewStatus !== "Active") decidedButInherited++;

      // The table wins; the text is the fallback, never an addition.
      let accountabilityCount = accountabilitiesByRole.get(page.id) || 0;
      if (accountabilityCount === 0) {
        accountabilityCount = countLines(extractText(props["Accountabilities"]));
        if (accountabilityCount > 0) accountabilityFallbacks++;
      }

      const roleType = extractSelect(props["Role type"]) || "Defined Role";

      // The Roles table a row lives in already says which circle holds it, so an
      // empty relation is recoverable rather than a lost edge. Counted, not
      // hidden: a run that leans on this is telling you the data has a gap.
      let circleNotionIds = extractRelationIds(props["Circle"]);
      if (circleNotionIds.length === 0) {
        const byTable = circleIdByName.get(String(table.circle || "").trim().toLowerCase());
        if (byTable) { circleNotionIds = [byTable]; attributedByTable++; }
      }

      nodes.push({
        id: `role-${roleIndex++}`,
        notionId: page.id,
        name: CORE_ROLE_TYPES.includes(roleType) ? roleType : name,
        fullName: name,
        purpose: extractText(props["Purpose"]),
        nodeType: "role",
        roleType,
        core: CORE_ROLE_TYPES.includes(roleType),
        domainCount: domainsByRole.get(page.id) || 0,
        accountabilityCount,
        circleNotionIds,
        status: reviewStatus,                       // Active or "Inherited — to review"
        ratifiedOn: reviewStatus === "Active" ? decided : "",
        reviewDate: extractDate(props["Review date"]),
      });

      for (const personId of extractRelationIds(props["Filled by"])) {
        if (!rolesByPerson.has(personId)) rolesByPerson.set(personId, []);
        rolesByPerson.get(personId).push(page.id);
      }
    }
  }

  const peopleTally = readTable("People (Register)", peoplePages, ["Name"]);
  peoplePages.forEach((page, i) => {
    const name = extractText(page.properties["Name"]);
    peopleTally.used++;
    nodes.push({
      id: `person-${i}`,
      notionId: page.id,
      name,
      fullName: name,
      status: "Active",
      nodeType: "person",
      // Circle membership is not recorded on this workspace's Register, so the
      // "member, no role recorded" edge has no source here and none is emitted.
      circleMembershipNotionIds: [],
      roleNotionIds: [...new Set(rolesByPerson.get(page.id) || [])],
    });
  });

  // What a Retired circle leaves hanging. The shared edge code drops any edge to a
  // circle that isn't drawn, and says nothing, so these are named here instead.
  // Whether retiring a circle should retire what is in it is a governance
  // question, not this script's: it reports, and the map shows them unattached.
  if (retiredCircleNames.size) {
    const circleNames = (ids) => ids.map((id) => `"${retiredCircleNames.get(id)}"`).join(", ");
    for (const n of nodes) {
      if (n.nodeType === "role" && n.circleNotionIds.length > 0 &&
          n.circleNotionIds.every((id) => retiredCircleNames.has(id))) {
        warnings.push(
          `Role "${n.fullName}" sits only in retired circle ${circleNames(n.circleNotionIds)}: ` +
          `drawn unattached. Retire the role or move it.`,
        );
      }
      if (n.nodeType === "circle") {
        const retiredParents = n.superCircleNotionIds.filter((id) => retiredCircleNames.has(id));
        if (retiredParents.length) {
          warnings.push(
            `Circle "${n.name}" has retired parent ${circleNames(retiredParents)}: drawn without ` +
            `its parent link, so one level below the top. Retire it or give it a new parent.`,
          );
        }
      }
    }
    console.error(`left out ${retiredCircleNames.size} retired circle(s)`);
  }
  if (retired) console.error(`left out ${retired} retired role(s)`);
  if (attributedByTable) {
    console.error(
      `${attributedByTable} role(s) had an empty Circle relation and were attributed to ` +
      `their Roles table's circle — worth fixing in Notion.`,
    );
  }
  if (decidedButInherited) {
    notes.push(
      `${decidedButInherited} role(s) named by a ratifying decision are still "Inherited — to review", ` +
      `so they are drawn unratified until their review status changes.`,
    );
  }
  if (accountabilityFallbacks) {
    notes.push(
      `${accountabilityFallbacks} role(s) have no rows in an Accountabilities table and were counted ` +
      `from their Accountabilities text instead.`,
    );
  }
  reportSources();

  return nodes;
}

// ─────────────────────────────────────────────── shared: levels
// Depth is how far a circle sits below the anchor, walked all the way up
// rather than guessed from its parent's parent. The previous version looked
// one generation up and capped at 2, which is correct for a three-level
// holarchy and silently wrong for a fourth — and a holarchy that cannot
// count its own depth cannot be drawn as one.
function assignLevels(nodes) {
  const notionToNode = {};
  nodes.filter((n) => n.nodeType === "circle").forEach((n) => { notionToNode[n.notionId] = n; });

  const depthOf = (n, seen = new Set()) => {
    if (!n || n.superCircleNotionIds.length === 0) return 0;
    if (seen.has(n.notionId)) {
      console.warn(`cycle in Super-circle at "${n.name}" — treating it as top level`);
      return 0;                                     // a cycle is bad data, not a hang
    }
    seen.add(n.notionId);
    return 1 + depthOf(notionToNode[n.superCircleNotionIds[0]], seen);
  };
  nodes.forEach((n) => { if (n.nodeType === "circle") n.level = depthOf(n); });
}

// ─────────────────────────────────────────────── shared: edges, vacancy, meta
// Everything below reads only the intermediate fields both readers produce, so
// the two workspaces share it. Changing it changes both maps.
function assemble(nodes) {
  const edges = [];

  const circleIdMap = {};
  nodes.filter((n) => n.nodeType === "circle").forEach((n) => { circleIdMap[n.notionId] = n.id; });
  const roleIdMap = {};
  nodes.filter((n) => n.nodeType === "role").forEach((n) => { roleIdMap[n.notionId] = n.id; });

  // sub-circle edges
  nodes.filter((n) => n.nodeType === "circle").forEach((n) => {
    (n.superCircleNotionIds || []).forEach((pid) => {
      if (circleIdMap[pid]) {
        edges.push({ source: n.id, target: circleIdMap[pid], type: "subcircle", label: "Sub-circle of" });
      }
    });
  });

  // A role sits in its circle. Sub-typed so the renderer can tell the
  // constitutional seats apart from everything else.
  const roleNodes = nodes.filter((n) => n.nodeType === "role");
  roleNodes.forEach((r) => {
    (r.circleNotionIds || []).forEach((cid) => {
      if (circleIdMap[cid]) {
        edges.push({
          source: r.id, target: circleIdMap[cid], type: "holds",
          roleType: r.roleType, core: r.core, label: r.roleType,
        });
      }
    });
  });

  // A person energizes a role. Never a circle: that collapse is what made a
  // vacant role invisible, because an unheld role produced no edge at all.
  const people = nodes.filter((n) => n.nodeType === "person");
  people.forEach((p) => {
    (p.roleNotionIds || []).forEach((rid) => {
      if (roleIdMap[rid]) {
        edges.push({ source: p.id, target: roleIdMap[rid], type: "energizes", label: "Energizes" });
      }
    });
  });

  // A role nobody energizes is vacant — now a fact about a node that exists,
  // rather than an absence of edges that nothing can draw.
  const held = new Set(edges.filter((e) => e.type === "energizes").map((e) => e.target));
  roleNodes.forEach((r) => { r.vacant = !held.has(r.id); });

  // Circle membership recorded on the circle but NOT via any role in it. Kept
  // as its own edge type, off by default, because where it appears it is
  // usually a disagreement between two records rather than extra information.
  people.forEach((p) => {
    (p.circleMembershipNotionIds || []).forEach((cid) => {
      const circleId = circleIdMap[cid];
      if (!circleId) return;
      const viaRole = roleNodes.some(
        (r) => (p.roleNotionIds || []).includes(r.notionId) &&
               (r.circleNotionIds || []).some((c) => circleIdMap[c] === circleId));
      if (!viaRole) {
        edges.push({ source: p.id, target: circleId, type: "member", label: "Member, no role recorded" });
      }
    });
  });

  const cleanNodes = nodes.map((n) => ({
    id: n.id,
    name: n.name,
    fullName: n.fullName || n.name,
    purpose: n.purpose || "",
    status: n.status,
    nodeType: n.nodeType,
    level: n.level,
    roleType: n.roleType,
    core: n.core,
    vacant: n.vacant,
    ratifiedOn: n.ratifiedOn,
    reviewDate: n.reviewDate,
    domainCount: n.domainCount,
    accountabilityCount: n.accountabilityCount,
    notionUrl: `https://notion.so/${n.notionId.replace(/-/g, "")}`,
  }));

  return {
    nodes: cleanNodes,
    edges,
    meta: {
      circleCount: cleanNodes.filter((n) => n.nodeType === "circle").length,
      personCount: cleanNodes.filter((n) => n.nodeType === "person").length,
      roleCount: cleanNodes.filter((n) => n.nodeType === "role").length,
      vacantRoleCount: cleanNodes.filter((n) => n.nodeType === "role" && n.vacant).length,
      unratifiedRoleCount: cleanNodes.filter((n) => n.nodeType === "role" && !n.vacant && !n.ratifiedOn).length,
      edgeCount: edges.length,
      // NOTE: deliberately no timestamp. A timestamp would make every run a
      // commit, so the git history would record when the job ran rather than
      // when the organisation changed. The commit date already says the former.
      source: "Notion API — generated by scripts/build-graph.mjs",
    },
  };
}

const READERS = { orgdev: readOrgdev, vdl: readVdl };

async function buildGraphData() {
  const read = READERS[source.schema];
  if (!read) {
    throw new Error(
      `Source "${SOURCE_NAME}" asks for schema "${source.schema}", which has no reader. ` +
      `Known schemas: ${Object.keys(READERS).join(", ")}.`,
    );
  }
  const nodes = await read();
  assignLevels(nodes);
  return assemble(nodes);
}

const graph = await buildGraphData();
writeFileSync(OUT, JSON.stringify(graph, null, 2) + "\n");
console.error(
  `graph.json [${SOURCE_NAME}]: ${graph.meta.circleCount} circles, ${graph.meta.roleCount} roles ` +
  `(${graph.meta.vacantRoleCount} vacant), ${graph.meta.personCount} people, ${graph.meta.edgeCount} edges ` +
  `-> ${OUT}`,
);
