# vdl-orgdev

The OrgDev system for **Quinta Vale da Lama, Lda.** — a Holacracy-derived governance implementation.
The Handbook in this repo describes how we work; the structure (Circles, Roles, Domains,
Accountabilities, Policies) is kept in the **VdL Notion workspace**, and the map is generated from it.

**Live org map:** https://valedalama.github.io/vdl-orgdev/
**The Handbook online:** [português](https://valedalama.github.io/vdl-orgdev/handbook/pt/) (definitive) · [English](https://valedalama.github.io/vdl-orgdev/handbook/en/) (translation)

---

## Start here

**Português: [README.pt.md](README.pt.md)** — the Portuguese entry point. The Handbook is a
Portuguese document and most of the people who use it work in Portuguese; that page is the front
door, not a translation of this one.

| You are | Read |
|---|---|
| New to the governance system | [`handbook/en/01_Who_We_Are_EN.md`](handbook/en/01_Who_We_Are_EN.md), then 03, 04 and the glossary in 09 |
| Holding a Circle Role | Circle Lead, Circle Rep, Facilitator or Secretary: what each Role is for, what it is accountable for, and how it is filled, in *The Circle Roles* section of handbook document 04 · [English](handbook/en/04_How_We_Work_EN.md#the-circle-roles) · [português](handbook/pt/04_Como_Trabalhamos.md#os-papéis-de-círculo) (definitive) |
| A Circle Secretary | **The Role** — what the Secretary is accountable for: Purpose, Accountabilities and Domain, in the *Secretary* section of handbook document 04 · [English](handbook/en/04_How_We_Work_EN.md#secretary) · [português](handbook/pt/04_Como_Trabalhamos.md#secretário) (definitive)<br>**The Manual** — how it is done, step by step · [`docs/en/secretary-manual.md`](docs/en/secretary-manual.md) · [português](docs/pt/manual-do-secretario.md) (definitive) |
| Looking for the Handbook | [português](https://valedalama.github.io/vdl-orgdev/handbook/pt/) (definitive) · [English](https://valedalama.github.io/vdl-orgdev/handbook/en/) (translation) — the contents pages; the sources are in [`handbook/`](handbook/) |
| Keeping a Circle's records in Notion | the Secretary Manual, above. [`docs/admin-guide.md`](docs/admin-guide.md) and [`docs/data-entry-sop.md`](docs/data-entry-sop.md) describe the **old** OrgDev workspace and are kept for history only |
| Working on the code | the rest of this page |

> **Reading the map** *(since 2026-12-12)*. The map is generated from the VdL Notion workspace. It
> shows the three working Circles, **VdL Operations, CasaOps and FarmOps** (the Handbook's
> Operations, Casa and Regenerative Farm), and six older sub-circles from the previous workspace.
> The **Anchor Circle** is not shown: it is no longer active, and VdL Operations will decide whether
> to become the Anchor Circle or take over its Domains and Policies.
>
> **Two statuses.** Everything inherited, whether from the Handbook (adopted only by silence) or
> from the old OrgDev workspace, is marked ***Inherited — to review*** until its Circle consents to
> it, through that Circle's review pack in Notion. Only what a Circle has consented to is
> **Active**, and a Role's *ratified* date is the date of the Governance decision that settled it.
> **To see the statuses on the map, press `c` to open the controls, then choose Colour by → Status.**
> Until a Circle has worked through its pack, the Handbook remains the working reference.

**Which governs, when they disagree:** the Handbook and adopted Policies first, then the Register of
Adopted Variations (document 05), then the [Holacracy Constitution
v5.0](https://www.holacracy.org/constitution/5-0/) as residual. A divergence not in the Register is
a defect, not a rule. See handbook documents 04 and 10.

> Renamed from `vdl-orgmap` on 2026-08-15, when this repo became the single home for OrgDev code and
> documentation. **The GitHub repo URL redirects (301); the old Pages URL does not** —
> `ludwa6.github.io/vdl-orgmap/` now returns 404. Renaming before the staff rollout was the point:
> no bookmarks to break.

---

## The one rule

> **Every file is either *written* or *generated*. Generated files live under a `generated/` path and
> carry a do-not-edit header. Nothing is both.**

Drift in this project has always come from the same place: a hand-written document describing a live
system. The schema documentation was wrong in four places within six months of being written, which
is why it is now generated rather than maintained.

## Layout

| Path | What | Written or generated |
|---|---|---|
| `index.html` | The org map — the staff-facing surface | written |
| `graph.json` | The org graph, from Notion. **Git history is the structural audit trail** | **generated** |
| `docs/` | SOP, admin guide, backlog, schema context | written |
| `docs/generated/` | Live Notion schema | **generated** |
| `scripts/` | Build scripts and the validator | written |
| `handbook/` | The Governance Handbook. The `NN_*.md` documents are the source; the `.docx` files and the two contents pages (`pt/index.md`, `en/index.md`) are generated from them — see [`handbook/README.md`](handbook/README.md) | written (`NN_*.md`) · generated (`.docx`, `index.md`) |
| `archive/` | Superseded material, kept for history — **not reference** | frozen |

## The three tiers

| Tier | Content | Changes | Home |
|---|---|---|---|
| 1 — Constitution | Holacracy v5.0 + the Register of Adopted Variations | almost never | the Constitution |
| 2 — Narrative | Purpose, Values, how we work, glossary | rarely, by a human | the handbook |
| 3 — **Structure** | Circles, Roles, Domains, Accountabilities, Policies, assignments | **every Governance Meeting** | each Circle's **Decision Log**, applied to that Circle's page in the VdL Notion workspace |

**Where the truth lives, and in what order.** *(Decided by Walt 2026-10-21, replacing "Notion is the
home of Tier 3".)* One canonical source feeds everything derived from it, with as little delay as possible:

*(Updated 2026-12-12.)*

1. **The structure lives in the VdL Notion workspace:** a shared **Governance Register** (Circles,
   People) and **one page per Circle** (Roles, Domains, Accountabilities, Policies, Decision Log,
   Meetings). Each Circle's Secretary edits that Circle's page.
2. **The Handbook's structural content (docs 05–08) has been imported there, marked *Inherited — to
   review*** (2026-12-11), together with what was worth keeping from the old OrgDev workspace. The
   Handbook was adopted only by silence, so each Circle now consents to its own part, through its
   review pack. Until it has, the Handbook remains the working reference.
3. **Once a Circle consents, its Decision Log is canonical.** Each decision a Governance Meeting
   takes is logged, then applied to the Circle's page.
4. **The map is generated from the VdL workspace** by a scheduled workflow,
   [`refresh-graph.yml`](.github/workflows/refresh-graph.yml): daily, and hourly in the run-up to
   an all-staff session. It can also be run on demand with "Run workflow". The validation sheets
   are still built from the old workspace and are due to be replaced
   ([#19](https://github.com/valedalama/vdl-orgdev/issues/19)).

**The old OrgDev workspace is archived and read-only.** Nothing in it is current; it is kept so that
every imported row can be traced back to where it came from.

## Credentials

The Notion keys live in **GitHub Actions secrets only** — never in this repo, never in the browser:
`NOTION_API_KEY_VDL` for the VdL workspace, `NOTION_API_KEY` for the archived OrgDev workspace.
This repo is public and generates its data from a credentialled source; all access goes through
`process.env` in the build scripts.

## Status — 2026-12-12

- **The map reads the VdL workspace** since 2026-12-12
  ([#19](https://github.com/valedalama/vdl-orgdev/issues/19)). The old workspace stays selectable in
  `notion-sources.json`, and `scripts/test/` checks on every push that its output has not changed.
- `docs/admin-guide.md`, `docs/data-entry-sop.md`, `docs/schema-context.md`, `docs/schema-current.md`
  and `docs/backlog.md` describe the old workspace. They are kept for history, not as reference.

### Earlier — 2026-08-15

- `scripts/replit-proxy-DEPRECATED/` is the retired Express proxy. Nothing runs it: the map has been
  served from `graph.json` since 2026-08-14. Kept only until the org migration, which deletes it.
  It is being replaced by a scheduled GitHub Action that commits `graph.json`. **It stays until the
  Action is proven against its output** — 23 nodes / 26 edges as of 2026-08-14.
- `docs/schema-current.md` is still the hand-written February version. It is superseded by
  `docs/generated/schema.md` as soon as `build-schema.mjs` exists.
