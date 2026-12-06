# vdl-orgdev

The OrgDev system for **Quinta Vale da Lama, Lda.** — a Holacracy-derived governance implementation.
The Handbook in this repo is the canonical record; Notion holds the live working copy of the
structure, and the map is generated from Notion.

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
| Administering Notion | [`docs/data-entry-sop.md`](docs/data-entry-sop.md), [`docs/admin-guide.md`](docs/admin-guide.md) |
| Working on the code | the rest of this page |

> ⚠️ **The map and the Handbook do not yet agree.** The Handbook describes four Circles — Anchor,
> Operations, Casa, Regenerative Farm. The map, generated from Notion, shows nine at two levels,
> under different names, and does not show the Anchor Circle at all. These are two portraits taken
> at different moments, not a bug. **Reconciling them is a governance decision** and is on the
> agenda for the first Governance Meeting. **Until then the Handbook is what holds.**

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
| 3 — **Structure** | Circles, Roles, Domains, Accountabilities, Policies, assignments | **every Governance Meeting** | **the Handbook** until it is adopted; then the Decision Log, applied to Notion |

**Where the truth lives, and in what order.** *(Decided by Walt 2026-10-21, replacing "Notion is the
home of Tier 3".)* One canonical source feeds everything derived from it, with as little delay as possible:

1. **Until the Handbook is adopted, the Handbook is canonical for the structure too.** Docs 05–08 set
   out each Circle's Purpose, Domains, Accountabilities and Policies. Where Notion disagrees, Notion
   is wrong, and it is corrected *from* the Handbook, not the other way round.
2. **After adoption, the Decision Log is canonical.** Each decision a Governance Meeting takes is
   logged, then applied to Notion; Notion is the live working copy of the structure.
3. **The map and the validation sheets are generated from Notion** by a scheduled workflow,
   [`refresh-graph.yml`](.github/workflows/refresh-graph.yml): daily, and hourly in the run-up to
   an all-staff session. It can also be run on demand with "Run workflow".

So, for now, the Handbook's enumerated sections are **not** generated from Notion. That was the
plan while Notion was presumed correct; a check on 2026-10-21 found most of the Handbook's
structural content missing from Notion.

## Credentials

`NOTION_API_KEY` lives in **GitHub Actions secrets only** — never in this repo, never in the browser.
This repo is public and generates its data from a credentialled source; all access goes through
`process.env` in the build scripts.

## Status — 2026-08-15

- `scripts/replit-proxy-DEPRECATED/` is the retired Express proxy. Nothing runs it: the map has been
  served from `graph.json` since 2026-08-14. Kept only until the org migration, which deletes it.
  It is being replaced by a scheduled GitHub Action that commits `graph.json`. **It stays until the
  Action is proven against its output** — 23 nodes / 26 edges as of 2026-08-14.
- `docs/schema-current.md` is still the hand-written February version. It is superseded by
  `docs/generated/schema.md` as soon as `build-schema.mjs` exists.
