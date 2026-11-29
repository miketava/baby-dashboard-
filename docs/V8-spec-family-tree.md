# V8 spec — Family trees (birth family genealogy, foster-family sandbox)

Status: **built in Baby Next 2.7.0** (Apps Script v1.12) · revised 2026-11-28 after the sandbox import (93 people, 149 links) · Target: Baby Next (redesign branch) first, 2.7+

## 1. Goal

A browsable family tree, first names only, that can hold real-world messiness: divorces, remarriages, step- and half-siblings, adoption, foster placements, and people who are only partly known. There are two trees, **Our family** (Mike's and Tracey's sides) and **Birth family**, joined by one shared person: **the child**. Our family is the sandbox for proving it out. The birth family gets filled in over time, in the app, by the family themselves.

No family data ever lives in the code. It lives in the user's Sheet and browser, like the logs. Tests use an invented family.

Not a genealogy product. No surnames, no record sources, no ancestry imports (GEDCOM is out of scope for v1).

## 2. Data model

Two kinds of records. Everything else is derived.

### Person
| field | notes |
|---|---|
| `id` | short stable id (`p1`, `p2`… or generated) |
| `tree` | `ours`, `birth`, or `both` (only the child, see §2a) |
| `name` | first name or nickname only; `?` allowed for unknown |
| `sex` | optional (`F`/`M`/blank). Only used for labels like "aunt/uncle" vs "parent's sibling" |
| `born` | optional `YYYY-MM` or `YYYY` (or `~1960`) |
| `died` | optional year or `✝` |
| `order` | optional birth order among siblings, used when birth dates are missing (e.g. a mom's 7 siblings with no dates) |
| `side` | optional free label: `Mike`, `spouse`, `mother's side`… |
| `note` | optional, short. Private |

### Link
| field | notes |
|---|---|
| `a`, `b` | person ids |
| `type` | `parent` (a is parent of b) or `partner` |
| `kind` | for `parent`: `bio` (default), `adoptive`, `step`, `foster`, `unknown`. For `partner`: `married`, `together`, `engaged`, `divorced`, `separated`, `widowed` |
| `start`, `end` | optional `YYYY-MM` / `YYYY` (partnerships; also when a foster link began) |
| `note` | optional (e.g. "wedding planned 2027-05") |

**Foster → adoptive:** changing the kind of the child's links from `foster` to `adoptive` keeps the old kind and date in the link's history (`was: foster since …`), so the tree can say "adopted 2027-xx".

### 2a. The child: one person, two trees
The child is a single Person with `tree: both`. In **Our family** the child hangs under Mike & Tracey (foster, later adoptive). In **Birth family** the child hangs under the birth parents (bio). It is never copied. Renaming the child or changing a detail updates both views.

### Derived (never stored)
- **Siblings**: share ≥1 parent. Full = same two bio parents; **half** = exactly one shared bio parent; **step** = parents are partners but no shared parent.
- **Grandparents, aunts/uncles, cousins, in-laws**: walked from parent + partner links.
- **Relation label to a focus person** ("Mike's half-brother", "Sam's maternal aunt"), EN/FR.

Why this shape: two tables are trivially editable in a Sheet, and any coupling (three marriages, kids from each) is just more rows. No special cases in storage.

## 3. Storage & sync
- New Sheet tabs **`Family People`** and **`Family Links`** (columns as above plus `Updated At` and `Deleted`; plain-text cells). Apps Script **v1.12** adds the `family` action and returns the trees in GET to the family only. Rows merge by key; the newer `Updated At` wins; deletions stay as tombstones.
- Locally: `bld2.family.v1` JSON `{ people:[], links:[] }`, synced like Config (last-write-wins per row by `id`; links keyed `a|b|type`).
- **Privacy:** never sent to viewer keys, never in reports, unless a later per-tree "share with viewers" toggle is added (off by default). Behind a module toggle `familyTree`, shown under **Placement → Birth Family** and also usable standalone (foster-family sandbox) by anyone.

## 4. Browsing (the tree view)
- **Layout:** rows by generation. Partners sit side by side, joined by a line: solid = together/married, dashed = divorced/separated. Children hang from the **couple's** connector, so kids of different partnerships hang from different connectors. A person with several partners has them on either side (or in sequence), each with its own branch.
- **Two trees, one anchor:** a big segmented slider at the top, **Our family ⇄ Birth family**, which you can tap or swipe. Switching keeps the child fixed in the same spot on screen while one tree slides out and the other slides in, so the child is the pivot. During a horizontal drag the outgoing tree follows the finger (same feel as the section swipe and the bottom-bar square), snapping at the halfway point or on a fast flick. The child's card gets a distinct ring in both trees.
- **Never mixed:** the two families are never drawn on the same canvas. Each tree is wholly its own space with its **own colour scheme** (e.g. Our family in the app's purple, Birth family in a distinct teal/green family), so you always know which one you're in at a glance: card tints, connector lines, slider segment, header chip.
- **Colour fades with distance from the child:** each card's tint and its connector lines get lighter the further the person is from the child, counted in family steps (parent, child or partner = 1 step; so parents 1, grandparents and aunts 2, cousins 3…). The child and parents are the richest shade, far cousins' in-laws nearly neutral. About 5–6 visible shades, capped so distant people never wash out completely. Only the tint fades: names stay full-contrast text. Re-centring on someone else doesn't change the fade; it's always measured from the child, so the gradient doubles as a "how close to our kid" map.
- **Each tree is a big canvas** you pan in every direction (it won't fit a phone screen): older generations up, younger down, each side of the family spreading sideways.
- **Focus:** each tree opens centred on the child. Tapping someone glides the canvas to centre on them. A "⌖ Back to [child]" button is always one tap away.
- **Zoom levels:** zoomed out, people are dots or initials so you see the shape; zoomed in, names and years appear.
- **Mini-map:** a small corner overview with the visible area boxed; tap or drag it to jump.
- **Collapsible branches:** a big branch folds into "+6" until opened; the tree opens with focus ± 2 generations expanded.
- **Gestures:** one-finger pan, pinch-zoom, double-tap to fit. Desktop: drag, wheel zoom.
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
1. **Data, import, list mode and basic editing** (add, rename, link, delete from the list), plus Sheet sync: you can build and keep a tree from day one. Prove the model on the sandbox import and check derived relations.
2. **Tree view** (layout, focus on the child, pan/zoom), with editing from the cards.
3. **The two-tree slider** with the child as the anchor; the birth-family tree wired into Placement → Birth Family.
4. Polish: foster → adoptive history, optional per-tree viewer sharing, export.

## 8. Tests
- Relation derivation: full/half/step siblings, cousins, in-laws, multi-marriage, adoptive vs bio.
- Layout: no overlapping cards; children under the right couple; 3-partner case (Jocelyne-style: three husbands, kids from two).
- Two-tree slider: the child keeps the same screen position across the switch; a drag past halfway switches, short of it springs back.
- Colour fade: steps from the child computed by breadth-first walk; the child and parents get shade 0–1; text contrast ≥ 4.5:1 at every shade.
- Same first names (two Emilies, two Roberts, two Alexandres) stay distinct by id; labels add context when needed ("Emilie, Kelly's daughter").
- Import: bad ids, dangling links, cycles.
- Privacy: nothing family-related in viewer GET or reports.
- Tap targets ≥ 44 px on the tree and sheets.

## 9. Open questions
- Should sex be stored at all, or should labels stay neutral ("parent's sibling")? Default: optional field, neutral labels when blank.
- Photos: out of scope for v1 (privacy and Sheet size).
