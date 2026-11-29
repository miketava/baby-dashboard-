# V8 spec — Family trees (birth family genealogy, foster-family sandbox)

Status: **draft, not started** · Target: Baby Next (redesign branch) first, 2.7+

## 1. Goal

A browsable family tree, first names only, that can hold real-world messiness: divorces, remarriages, step- and half-siblings, adoption, foster placements, and people who are only partly known. Mike's own family (his side and his spouse's) is the sandbox for proving it out. A tree for the child's birth family comes later and gets filled in over time.

Not a genealogy product. No surnames, no record sources, no ancestry imports (GEDCOM is out of scope for v1).

## 2. Data model

Two kinds of records. Everything else is derived.

### Person
| field | notes |
|---|---|
| `id` | short stable id (`p1`, `p2`… or generated) |
| `tree` | which tree: e.g. `foster`, `birth` |
| `name` | first name or nickname only; `?` allowed for unknown |
| `sex` | optional (`F`/`M`/blank). Only used for labels like "aunt/uncle" vs "parent's sibling" |
| `born` | optional year (or `~1960`) |
| `died` | optional year or `✝` |
| `side` | optional free label: `Mike`, `spouse`, `mother's side`… |
| `note` | optional, short. Private |

### Link
| field | notes |
|---|---|
| `a`, `b` | person ids |
| `type` | `parent` (a is parent of b) or `partner` |
| `kind` | for `parent`: `bio` (default), `adoptive`, `step`, `foster`, `unknown`. For `partner`: `married`, `together`, `divorced`, `separated`, `widowed` |
| `from`, `to` | optional years (partnerships mainly) |

### Derived (never stored)
- **Siblings**: share ≥1 parent. Full = same two bio parents; **half** = exactly one shared bio parent; **step** = parents are partners but no shared parent.
- **Grandparents, aunts/uncles, cousins, in-laws**: walked from parent + partner links.
- **Relation label to a focus person** ("Mike's half-brother", "Sam's maternal aunt"), EN/FR.

Why this shape: two tables are trivially editable in a Sheet, and any coupling (three marriages, kids from each) is just more rows. No special cases in storage.

## 3. Storage & sync
- New Sheet tabs **`People`** and **`Links`**, columns exactly as above. The Apps Script adds `family` read/write actions (script version bump).
- Locally: `bld2.family.v1` JSON `{ people:[], links:[] }`, synced like Config (last-write-wins per row by `id`; links keyed `a|b|type`).
- **Privacy:** never sent to viewer keys, never in reports, unless a later per-tree "share with viewers" toggle is added (off by default). Behind a module toggle `familyTree`, shown under **Placement → Birth Family** and also usable standalone (foster-family sandbox) by anyone.

## 4. Browsing (the tree view)
- **Layout:** rows by generation. Partners sit side by side, joined by a line: solid = together/married, dashed = divorced/separated. Children hang from the **couple's** connector, so kids of different partnerships hang from different connectors. A person with several partners has them on either side (or in sequence), each with its own branch.
- **Focus:** the tree is centred on one person (default: Mike, or the child for the birth tree). Tapping someone re-centres on them with a short glide. A "Back to …" chip returns to the default.
- **Range:** shows focus ± 2 generations, plus each visible person's partners and children. "Show more" expands a branch. This keeps big families readable on a phone.
- **Gestures:** pan, pinch-zoom, double-tap to fit. Desktop: drag, wheel zoom.
- **Cards:** name, years if known, a small badge for adoptive/step/foster, ✝ if deceased, `?` style for unknowns.
- **List mode:** a plain grouped list ("Parents · Siblings · Partner · Children · Aunts & uncles · Cousins") for accessibility and for quick checks.

Implementation note: a small custom layered layout (assign generation by parent links, order within a row by couple grouping, then position) with SVG. Libraries (family-chart, dTree) are considered as a fallback if multi-partner layout gets hairy. Single-file build means any library gets inlined.

## 5. Editing (phone first)
- Tap a person → sheet with **＋ Parent · ＋ Partner · ＋ Child · ＋ Sibling**, Edit, Delete.
  - ＋ Child on someone with partners asks "with whom?" (or "unknown/other").
  - ＋ Sibling asks "full / half (which parent) / step", then creates the links.
- Edit link kinds and years from the line between two people (tap the connector).
- Unknown placeholder people are first-class: "? (Sam's father)" can be named later.
- Undo snack after every change (same pattern as Quick Log).

## 6. Import / export
- **Import from paste:** the People and Links tables pasted from Excel/Sheets (tab-separated), or JSON. Validates ids, flags dangling links and cycles (someone as their own ancestor).
- **Export:** JSON download; the Sheet tabs are the live backup.
- For the sandbox, Claude converts a plain-text description into the two tables.

## 7. Phases
1. **Data + list mode + import** (no drawing yet): prove the model on Mike's family, check derived relations are right.
2. **Tree view** (layout, focus, pan/zoom), read-only.
3. **Editing** on the tree, Sheet sync, Apps Script tabs.
4. **Birth-family tree** wired into Placement → Birth Family; optional per-tree viewer sharing.

## 8. Tests
- Relation derivation: full/half/step siblings, cousins, in-laws, multi-marriage, adoptive vs bio.
- Layout: no overlapping cards; children under the right couple; 3-partner case.
- Import: bad ids, dangling links, cycles.
- Privacy: nothing family-related in viewer GET or reports.
- Tap targets ≥ 44 px on the tree and sheets.

## 9. Open questions
- Should sex be stored at all, or should labels stay neutral ("parent's sibling")? Default: optional field, neutral labels when blank.
- Same person in two trees (e.g. the child is in both foster and birth trees)? v1: separate copies; v2 maybe cross-tree links.
- Photos: out of scope for v1 (privacy and Sheet size).
