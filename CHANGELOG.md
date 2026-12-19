# Changelog — Baby Routine Dashboard

Versions follow `major.minor.patch`: a new minor number adds features, a patch number (e.g. 1.20.1) is a fix or tweak. The dashboard (`index.html`) and the Apps Script (`Code.gs`) have separate version numbers; the dashboard shows both in **Settings → About & changes** and puts up a notice when your script is older than it needs.

The first time someone opens the app after an update, a **What's new** popup lists the changes since the version they last saw.

**How to release a new version:** bump `APP_VERSION` and add an entry at the top of `CHANGELOG` (both in the dashboard's constants), in English and French. Only bump `SCRIPT_VERSION` in `Code.gs` and `REQUIRED_SCRIPT` in the dashboard when the script itself changes.

---

## v3.30.0 — 2026-12-19 · Apps Script v1.18

- V19 family tree fixing and printable tree: Place sheet and person picker, "same parents as…", merge (`Into` remap on sync), move child, guardian kind, contact status (never printed), loose ends, Table view, drag-to-link, two-sided printable SVG tree (Nunito OFL inlined, Letter / A4 / Tabloid / A3, ink-saving, PNG).
- Apps Script **1.18**: `Contact` and `Into` columns on `Family People`; older tabs gain them by header.

## v3.29.0 — 2026-12-17 · Apps Script v1.17 (no script change)

- V18 Family report (`src/features/family-report.js`): a monthly one-page letter for grandparents (top line, four numbers, one chart, what we noticed, favourites, firsts, things she says from 18 months, note). Kinds in `FR_NEVER` never feed it; notes are read only from milestones and 💬 quotes. New `quote` tag (💬 chip in Quick Log). Settings: `frTitle`, `frTo`, `frLang`, `frSec`, `frSizeUp`, `frPlaceOk`.

## v3.28.2 — 2026-12-17 · Apps Script v1.17 (no script change)

- Money: trip and expense dates may be after today (`isPlanned`); such rows are listed as 🗓 planned and kept out of month totals, unclaimed amounts, Mark as claimed and claim reports until their day.

## v3.28.1 — 2026-12-16 · Apps Script v1.17 (no script change)

- Speed: `analyze()` looks only at the events within 3 days of each day (same results, checked on 365 days / 6.7k rows: load 725 → 209 ms, analyze 607 → 65 ms); `foodsOf()` builds its word patterns once and remembers results (Nutrition 257 → 155 ms).

## v3.28.0 — 2026-12-16 · Apps Script v1.17 (no script change)

- `src/` is now generated from the CribSheets app repo by `tools/sync-web.js` (everything but the store, purchases, bundled music, feedback tickets and app-only tweaks), so the two editions can't drift. Brings in the app's V15 onboarding, sandbox, daycare and fixes; the web wizard keeps the Google Sheet option. Checked with the smoke test (every view, Settings page and report, EN/FR, phone and computer).

## v3.27.1 — 2026-12-15 · Apps Script v1.17 (no script change)

- Quick Log form: milk input `step="any"` (was 0.5 oz / 5 ml), decimal keypad.

## v3.27.0 — 2026-12-15 · Apps Script v1.17 (no script change)

- Day milk total: feeds before `S.milkNightCut` (default 210 = 03:30; 0 = by date) belong to the day before (Overnight window). Setting in Display & day.
- `milkGapNudges(D)`: nap 1 / nap 2 / bedtime with milk in [start − 90, start + 30] on ≥ 70 % of ≥ 5 of the last 14 days; today's sleep started 15 min–6 h ago with none → Today callout (Log it → form prefilled with the usual category, start − 15, median amount; No milk this time → `cs.milkno`).

## v3.26.4 — 2026-12-15 · Apps Script v1.17 (no script change)

- Day view: instant marks grouped when within 30 min of the group's first (`.dvm.grp`, two distinct icons + count); tap → `dvGroup()` sheet listing them; row → `dvInfo()`.

## v3.26.3 — 2026-12-15 · Apps Script v1.17 (no script change)

- Awake / Restless: Value = minutes asleep during the period (`ev.asleepIn`, capped at its length); `dozed()` in day metrics moves them from overnight awake to night sleep and the 24 h total; field with 10–50 chips in the form; “😴 40m of it asleep” on the entry.

## v3.26.2 — 2026-12-15 · Apps Script v1.17 (no script change)

- Quick Log: ✂️ Grooming preset (`groom`, grooming module) opens the Grooming & skin mini sheet; Brush teeth: tap → form, hold → `logBrush()` (was one tap).

## v3.26.1 — 2026-12-13 · Apps Script v1.17 (no script change)

- Settings → Care & creams (`care`, needs the grooming module): the creams editor (`creamsSectionHTML`, split out of `groomCardHTML`) in `#setCreams`; the save handler reads the form from whichever box was clicked.

## v3.26.0 — 2026-12-12 · Apps Script v1.17 (no script change)

- Settings: grouped nav (`#setNav .sgrp` headers); `general` split into `general` (This phone), `display` (Display & day) and `notes` (Notes & privacy); SET_INFO entries; search link for private notes → `notes`; Foods page rewritten in plain words.
- Fix: the More sheet (3.25.2) referenced the app-only `SANDBOX`, which threw in the web edition's nav render and stopped the page; now guarded with `typeof`.

## v3.25.3 — 2026-12-12 · Apps Script v1.17 (no script change)

- Guided tour icon 🧭 in the More sheet.

## v3.25.2 — 2026-12-12 · Apps Script v1.17 (no script change)

- More sheet regrouped: `records` group (Money, Data + Report, Import CSV), App group (Settings, feedback, tour, theme, sandbox), My check-in in Daily; no one-button groups. `#morePlus` slot (app only: the CribSheets+ bar).

## v3.25.1 — 2026-12-12 · Apps Script v1.17 (no script change)

- Settings → About: space between the app name and the version.

## v3.25.0 — 2026-12-12 · Apps Script v1.17 (no script change)

- Vaccine schedules for all ten provinces (`VAX_PROVINCES`, `VAX_TABLES`, `vaxOptions`), from each province's published schedule (checked Dec 2026); disease names, not brands. Ontario adds varicella at 15 months. Territories: no schedule yet. Wizard guesses the province from the time zone (`vaxGuess`).

## v3.24.8 — 2026-12-12 · Apps Script v1.17 (no script change)

- Phone Timeline (Day layout): an Entries card under the column lists the day's entries in order (`dvEntries`), same rows as Today's entries; tap for the day drawer, ✏️ to edit; 10 shown, “Show all”.

## v3.24.7 — 2026-12-12 · Apps Script v1.17 (no script change)

- Header warning pill counts what the Data health window lists: a Logged-twice pair kept as both (`S.dupKeep`) no longer shows as “1 parse warning”.

## v3.24.6 — 2026-12-11 · Apps Script v1.17 (no script change)

- Visits: tapping Pick-up on the Today card saved a plain Handover (without the pick-up tag), so the visit stayed open and the Pick-up button stuck. The card now keeps the tag, notes and people; a plain Handover during an open visit counts as its pick-up, which also fixes rows already saved.

## v3.24.5 — 2026-12-10 · Apps Script v1.17 (no script change)

- Food picker: while the typing box has focus, the chip area (`.fpick.locked`) keeps the height it had (≤ 34% of the screen), with matches bottom-aligned above the box and scrolling if needed; released 400 ms after leaving the box. Typing no longer shifts the box as Recent/Often filter down to matches.

## v3.24.4 — 2026-12-10 · Apps Script v1.17 (no script change)

- Tablets (touch and wider than 720 px): Timeline defaults to columns (`tlOrient()`; picking Rows/Columns sets `S.orientTouched` and is kept), 7 days per page (‹ Earlier / Later ›, `UI.tlPage`), sized to the screen with day headers as tall as the busiest day's labels. Finger-sized buttons, chips, tabs and inputs (`(pointer:coarse) and (min-width:721px)`).
- Filters: "Make default" on every Filtered notice saves the current filters as this device's default (`bld.filterdefault.v1`); the notice only shows when filters differ from it, and ✕ Clear returns to it. "↺ Original filters" in the filter bar forgets it. Reset-all clears it too.

## v3.24.3 — 2026-12-10 · Apps Script v1.17 (no script change)

- Food picker: the chips (On the plate / Matches / Recent / Often) render above the typing box in the phone Food sheet and the Quick Log form, and the box scrolls to the middle when focused, so the on-screen keyboard never covers the matches. Also removes a stray `>` after the Quick Log Tags box.

## v3.24.2 — 2026-12-10 · Apps Script v1.17 (no script change)

- Money reminders (`moneyAlerts` → `alertsHTML`) carry actions, so a done task can be cleared where it's flagged: TFSA → ✓ Transferred (`data-mntransfer`); a month to claim → ✓ Claimed (new `data-mnclaimed`: marks that month's claimable rows) and Report (new `data-mnclaimrep`: opens the claim report for that month); last month's unsettled $5/day → Log missing / Set aside. Undo on each. Reported through Send feedback (0.9.0).

## v3.24.1 — 2026-12-10 · Apps Script v1.17 (no script change)

- Money icon 💰 → 💵 (green bill reads as money; the beige bag didn't): nav, Settings menu, search, section comments. Old changelog entries keep 💰.

## v3.24.0 — 2026-12-09 · Apps Script v1.17 (no script change)

- **V13 parent check-in** (`src/features/parent-check.js`; spec: *V13 spec — parent check-in*): a Today card from 18:00 (or once bedtime is logged): sleep in the last 24 h (30-min steps, or "in bits"), meals, water, shower, time for yourself, mood (optional, "Stop asking this"). On for new families; a one-time tip for families already logging. More → My check-in: today, the week (4 weeks behind a link), settings (time, mood, one-parent wording, delete history) and help lines. Weekly-pattern suggestions at most once a week; a rough run shows Info-Social 811 / 811, Postpartum Support International and 988. Four private badges (Checked In, Took a Break, Hydrated, Fed the Feeder). Device-only storage `bld.parent.v1`; `tests/parent_check.test.js` checks nothing reaches the Sheet, the queue, the network or any export.

## v3.23.2 — 2026-12-09 · Apps Script v1.17 (no script change)

- Coming-up date chips (`styles-base`): no overflow clipping; the top bar and date carry their own corners and the Tomorrow / today-has-a-visit rings are outlines, not shadows. Android's WebView drew the clipped inside a pixel or two off the frame.
- Header, day drawer and full-screen windows clear the iPhone notch and home bar (Home Screen use).

## v3.23.1 — 2026-12-09 · Apps Script v1.17 (no script change)

- Visit rows: the pick-up line (and its notes) goes inside the entry's text column; it was appended after it, so the grid put it under the time.

## v3.23.0 — 2026-12-09 · Apps Script v1.17 (no script change)

- Sync progress (`src/ui/sync-progress.js`, hooked into `syncLive`): a thin bar at the top that steps through what a sync is doing and creeps within each step; a caption on syncs someone asked for. Each step is timed: the toast gives the total, `SYNC_PROG.last` and the console the breakdown.

## v3.22.2 — 2026-12-09 · Apps Script v1.17 (no script change)

- Visit rows (`src/features/visit-people.js`): a pick-up merged into its drop-off's row now shows its own notes and private note under the pick-up line (they were dropped).

## v3.22.1 — 2026-12-09 · Apps Script v1.17 (no script change)

- Water's icon is now a cup 🥤 (was 🚰) everywhere: Quick Log, Today, timeline, search, the Hydration Station badge.

## v3.22.0 — 2026-12-08 · CribSheets · Apps Script v1.17 · Reminders 2.2

- **Food picker** (`features/food-picker.js`). `foodDB()` (memoized on the event list): every food from meal rows via `foodsOf` (tags + dictionary words in notes) with counts, 60-day counts, last time and per-meal last time. `foodSuggest(cat, typed, have)`: Recent (8, this meal's first), Often (8, `n60 ≥ 2`, this meal weighted), and matches for the typed text (prefix, word start, substring; known foods + the food dictionary). `foodPickHTML` renders the rows; unknown foods get ✨.
- Phone Food sheet: "What she ate" (type, Enter or comma adds; chips toggle) above the outcome buttons; the foods are captured before the sheet closes (`FP_MEAL`) and added to the row's Tags by a `quickAppend` wrapper, and carried into the full form (`FP_CARRY`). Quick Log form: `#qlFood` under Tags for meal categories, replacing the word being typed when a match is tapped.

## v3.21.0 — 2026-12-08 · CribSheets · Apps Script v1.17 · Reminders 2.2

- **Huckleberry import** (`features/import-huck.js`; Settings → Backup & sync). `huckParse(text)` reads the export (Type, Start, End, Duration, Start Condition, Start Location, End Condition, Notes): Sleep → Nap / Night (`huckSleepCat`: 5 h+, or 2 h+ starting near bedtime or before 5:00); breast feeds → one Breastfeed row per side (`00:07R` = 7 min, back to back in the order listed); bottles → Milk with formula / breast-milk tags, ml or oz → oz; diapers Pee / Poo / Both (+ colour from Duration); pumping → Left / Right + total; growth → Weight / Height / Head; meds; temperature; solids → a meal by time; tummy time, bath, potty; other types kept as their own category. Times are read as the phone's local time; dates `YYYY-MM-DD HH:MM`, `M/D/YYYY h:mm AM` and day-first when unambiguous.
- **Merge**: rows matching an existing event (same kind and day, start within 10 min; measurements by value) or repeated in the file are skipped. Preview (`huckPreviewHTML`) before anything is written; multi-child: rows go to the active child.
- **Apps Script v1.17**: `appendMany` writes up to 2,000 rows in one `setValues`, adding missing columns, each stamped Logged At. The dashboard sends batches of 400. `REQUIRED_SCRIPT` 1.17.

## v3.20.1 — 2026-12-08

- **Header score pill always shown** when the routine score and schedule are on: “Today —” until three parts of the day can be scored (`scoreDay` needs 3), then the score as before.
- **Tap → routine calendar:** opens Patterns, unfolds the calendar card if folded, and scrolls it under the sticky header (`goRoutineCalendar`). Today's breakdown is a tap on today in the calendar.

## v3.20.0 — 2026-12-08 · CribSheets · Apps Script v1.16 · Reminders 2.2

- **Calendar** (`features/calendar.js`, view `calendar`, daily group after Timeline). `calEvents(D)`: planned visits (`DATA.base.planned`, else logged Visit rows), calendar appointments accepted for this child or unanswered (faded, `?`), else logged Home Visit / Medical rows; Vaccine rows and vaccines due from `vaxStatus()`; the birthday. Month grid (`UI.calMonth`, `UI.calDay`), day list with a jump to the day drawer, Coming up (21 days). Not affected by the date filters.
- **Week start**: `S.weekStart` (0–6, default 1 = Monday), Settings → General. `weekStartOf(D)` and `wdHeads()` used by the routine calendar (`calendarHTML`), the "This week" filter and the story's chapters. QPIP weeks stay Sunday-based (that's the government's week); Rainbow Plate stays Monday–Sunday.

## v3.19.3 — 2026-12-08 · CribSheets · Apps Script v1.16 · Reminders 2.2

- **New icon** (moon + sheet): `icon-192/512.png`, `icon-maskable.png`, `apple-touch-icon.png`, a new `favicon.svg` + `favicon-32.png` (replacing the 🌙 emoji favicon), and the header and welcome-screen logo, inlined at build time from `brand/logo.svg` (`{{BRAND_MARK:id}}` placeholders).
- All icons come from `tools/make-icons.py` (`tools/brand_mark.py` draws the mark; needs `rsvg-convert` and Pillow).
- Service worker cache `cribsheets-v2`, so installed copies fetch the new icons.

## v3.19.3 — 2026-12-08 · CribSheets · Apps Script v1.16 · Reminders 2.2

- Feed and Milk sheets: the "Start left" 🤱 is mirrored so the baby sits on the side named (`.m2flip`, `scaleX(-1)`).

## v3.19.2 — 2026-12-07 · CribSheets · Apps Script v1.16 · Reminders 2.2

- **Oral hygiene card** moved out of the Teeth card into its own card (`data-mod="teeth" data-htab="care"`) before Grooming & skin; `oralHTML` drops its own heading. Search entries point to Health → Care.

## v3.19.1 — 2026-12-07 · CribSheets · Apps Script v1.16 · Reminders 2.2

- **Frozen header.** `header.app` is `position: sticky; top: 0` (z 45; static in print). `ui/sticky-header.js` publishes its height as `--hdrh` (ResizeObserver), and `.filterbar`, `.dvnav` and `.tl-head` stick at `top: var(--hdrh)`.

## v3.19.0 — 2026-12-06 · CribSheets · Apps Script v1.16 · Reminders 2.2

- **Bath cadence.** `targets.bathEvery` (default 2) and `targets.bathAvoidVisits` (placement path switch, default off). `bathNightOn(D)`: past days = a bath was logged; today and later = simulated from the last bath logged, skipping visit days (logged or on the calendar) when set. Template steps carry `bath: 'yes' | 'no'` (`bathTag` also reads legacy weekday-based bath / bedtime routine pairs); `forWeekday` and `withRoutines` filter with `itemOnNight`. Template editor: Any night / Bath nights / Not bath nights. `migrate6` converts stored templates and seeds `bathEvery` from `bathMin`. Today pill and the bath cadence card use the cadence.
- **Reminders.gs 2.2**: `bathTag_` / `bathTonight_` (bath rows from the last 40 days, `bathEvery`, `bathAvoidVisits` with a logged or calendar visit). Needs a re-paste.

## v3.18.0 — 2026-12-06 · CribSheets · Apps Script v1.16

- **New badges** (`features/badges-more.js`, pushed onto `ACHIEVEMENTS`): bookworm, library, again, reader, bedtimestory · sensei (per-day limit by age via `scrLimitOn(D)`), critic · claws, dremel (shown once the grinder is used), snip, lotion, creamrun · porcelain, dryspell · liquidgold, tetris, fifo, inspector (`achPumpOn`: not on the placement path, needs `breastOn()`) · poweruser (App Use minutes, household).
- **Trophy Case** (`trophy`, `meta: true`, always last): value = badges with a first tier earned; tiers fixed `TROPHY_TIERS = [5, 10, 20, 30, 40, 50, 60, 75]`, shown up to the number of badges available (not hidden by `show()` or by hand). Never change a threshold; add higher ones. `computeAchievements` now builds the list in a loop and passes it to meta badges. Two new tier names: Cosmic, Eternal.
- **Stash history**: `S.stash.hist` (`[iso, add|feed|toss|check, n]`, last 1,500) via `stashLog`, since used items leave `S.stash.items`.
- **Stats**: `funMoreTotals` / `funMoreRecords` for stories, screen, grooming, potty, pumping and app use; "Who logged what" names the new kinds.

## v3.17.0 — 2026-12-06 · CribSheets · Apps Script v1.16

- **Books & stories** (`features/books.js`, module `books`, on by default). Category "Story Time" (kind `book`): Content = title, Given By = reader, Value = times in a row, Outcome = ★–★★★★★. Tags: format (board-book, soft-book, touch-and-feel, picture-book, chapter-book), moment (bedtime, nap-time, daytime, calming, car; guessed from the time and today's plan), engagement (fussy, listening, chewing, turning-pages, pointing, naming, reading-along, asked-for-it, picked-it).
- Story tile + quick sheet, Quick Log preset and form chips (a known title fills its format), toast on a reading "first", glance chip. Section `books`: KPIs, stacked per-day chart by moment (chart → day), favourites table with Copy, "A reader growing" steps. `S.books.favs` Config-synced. Search entries and synonyms.

## v3.16.0 — 2026-12-06 · CribSheets · Apps Script v1.16

- **Grooming & skin** (`features/care-potty.js`, module `grooming`). Category "Grooming" (kind `groom`): tags nails / haircut / hair-wash / cream / nose / ears, hands / feet, clipper / file / grinder / scissors, at-home / salon; Value = cream name. Quick sheet (tile), Health → Care card (last done per item, haircut count, first haircut → Milestone row), nail reminders (7 / 14 days) on Today.
- **Creams** (`S.creams`, Config-synced): name, area, perDay, from / until, why, replaces. Check-offs (hold the tile, Today pill, glance chip n/perDay), 14-day strip, Change cream (old ends yesterday with why) / Stop; doctor summary line with adherence and history.
- **Potty training** (module `potty`). Category "Potty" (kind `potty`): pee / poop / both / nothing / dry-check / dry-night, in-potty / accident, asked / prompted, dry / wet, sticker / treat / praise. Tile + quick sheet, glance chip, Today pill with time since last pee (amber after `S.potty.every`, default 90 min), section: KPIs (today, % in the potty, % asked, accident-free streak, dry checks / nights), stacked per-day chart.
- **Age offers.** `screen` and `potty` default off and are offered on Today (phone home and the details) at 18 months: on / in a month / no (`S.profile.offered`).
- Glance chips on the phone home for screen time, potty, creams and the milk stash (the Today pills only show in the details view on phones).

## v3.15.1 — 2026-12-06 · CribSheets · Apps Script v1.16

- **End time from the start.** Tapping (pointerdown / focus) a blank End Time in the Quick Log form fills Start + `typicalDur(category)`: median duration of that category over the last 15 days (≥ 2 entries), else a per-kind default (awake 20, nap 60, bath 20…, 15). Existing values are never touched.

## v3.15.0 — 2026-12-06 · CribSheets · Apps Script v1.16

- **Pumping** (`features/pumping.js`, only when `breastOn()`). Pump rows: Value = total, new **Left** / **Right** columns, tags for side, destination (fed-now / fridge / freezer / discarded), place (home / work / out / car), comfort, `unusual-colour`. Left + Right fill the total and side live; Value / Left / Right are also sent when ending a session. Feeding → Pumping card: per day / per session / L·R split, stacked per-day chart (left, right, not split; taps open the day), per-place averages, comfort chips, pump & flange setup (`S.pumpSetup`).
- **Milk stash** (`S.stash`: portion + items {where, oz, pumped, frozen, thawed}), synced via Config (`CFG_GLOBAL_KEYS` + `stash`, `pumpSetup`). CDC ages: fridge 4 d, thawed 24 h (no refreeze), freezer best 6 mo / max 12 mo from first frozen. Bottle tiles per shelf (fill = amount ÷ portion, use-by line, ⚠ past), portion slider, ＋ portion; actions give (logs a breast-milk bottle), thaw, freeze, amount, toss; "Still right" check. Pump saves to fridge/freezer add items; a breast-milk bottle logged elsewhere offers "Take it" (oldest first). Today budget pill with fridge/freezer totals and due count.
- Milk sheet shows Breast left / right (with last-feed side hints) when breastfeeding without the Newborn module.

## v3.14.2 — 2026-12-06 · CribSheets · Apps Script v1.16

- **Today's plan, folded.** Just happened / Now / Next boxes (Now: the plan item in progress, else what's ongoing, else awake until the next item) and a Full schedule toggle (`UI.planFull`, kept like `UI.planPast`). A box opens the full list scrolled to its row (Just happened also opens "earlier today").

## v3.14.1 — 2026-12-05 · CribSheets · Apps Script v1.16

- **Screen time links.** New **Link** column (http/https only); pasting one sets the platform from its host. `scrLinkFor`: the row's link, else a search URL (YouTube, YouTube Kids, Netflix, Prime Video, Apple TV CA), the service's home (Disney+, Crave, Paramount+, Tou.tv — no stable search address), else JustWatch Canada. Shown in Greatest hits (Watch column, included in Copy) and on screen entries in the day panel. The latest link per title is remembered and filled in from the quick pick.

## v3.14.0 — 2026-12-05 · CribSheets · Apps Script v1.16

- **Screen time** (`features/screen-time.js`, module `screen`: on by itself from 18 months with a DOB, else via Settings). Category "Screen Time" (kind `screen`, durational). Tags: screen / kind / platform (single), mood (multi), `background`; Outcome / Rating ★–★★★★★; new columns **Content** and **Episode** (added by the script on first use). Counted minutes: video calls 0, background ×0.5. Limit per child `S.screen.limit[kid]` (blank = by age: 0 before 24 mo, 60 to 5 y, 120 after); favourites `S.screen.favs`. Quick Log pills + content quick picks (history first) that restore last platform/screen/episode; End form asks mood + stars. Today budget pill (red over the limit), toast after a save that goes over. Section: KPIs, stacked bars by content / platform / screen / kind with the limit line, moods, Greatest hits (avg stars, top platform, last episode, copy).
- **Timeline (phone day view):** date button marked today (green) or "N days ago" (amber), and a Today » button.

## v3.13.0 — 2026-12-05 · CribSheets · Apps Script v1.16

- **App use (Stats).** Per device per day: opens (launch, or back after 5+ min away), refreshes (manual ↻ only), active minutes (visible and input within 2 min, 15 s ticks), entries logged (Quick Log appends). Stored in `bld.use.v1`, sent as `{action:'usage', rows}` to the new **App Use** tab (one row per Date + Device, replaced), on sync, every 5 min and via `sendBeacon` when the app is hidden. Stats card: by person (platform split bar), by platform table, minutes per day chart; 7 / 30 / all (`UI.useRange`).
- **Apps Script v1.16.** `usage` action (the family secret, or a viewer key whose rows are named `👁 <label>`; viewer keys can't do anything else); `usage` in doGet for the family only. Redeploy needed (`REQUIRED_SCRIPT` 1.16).

## v3.12.0 — 2026-12-05 · CribSheets · Apps Script v1.15

- **Chart → day.** `mkChart` takes `days` (D per x index) or `dayEvs` ([D, id] per point); scatter points carrying `.e` open their entry unless the chart has its own click. Tooltip footer: "Tap again to see the day's entries" (touch) / "Click to…" (mouse). Touch needs a second tap on the same bar within 8 s; mouse opens on click. Wired: daily milk, fluids, sleep per day, routine score, diapers, feeds, family contact per day, temperature.
- **Day panel tabs.** Entries (default, the evlist) / Summary (score parts + totals), remembered in `UI.drTab`; `openDrawer(D, evId, tab)` — an entry or a chart opens on Entries. 🗓️ Timeline button: sets `UI.tlDay`, opens the timeline on that day (phone day layout) or scrolls to its row (strips), flashed.

## v3.11.1 — 2026-12-05 · CribSheets · Apps Script v1.15

- **Fix:** header icon buttons centre their icon (`justify-content:center`); on phones the buttons are wider than the icon and it sat to the left.

## v3.11.0 — 2026-12-05 · CribSheets · Apps Script v1.15

- **Search everything** (`features/search.js`). 🔍 in the header, `/` or Ctrl/⌘-K. Sections: Features (curated catalog of where to log / see each thing, plus every section card on the page), Logs (events: category, notes, private notes [not for viewer keys], tags, Present, Given By, value; money rows), Day summaries (cached text), Reports, Settings (every pane, its headings and field labels, harvested per language; plus aliases like Apps Script, viewer keys, private notes), What's new (changelog). Kind pills, per-section limit 5/10/20 (`S.searchMax`) with Show all, recent searches (`UI.srRecent`).
- Matching: accent/case-insensitive, prefix, substring, Levenshtein typos (1, or 2 for long words), synonym groups EN/FR, spaces ignored ("apps script" = "appscript"), all words required (one in two may be missing when nothing else is found).
- Going to a result: view + Health tab + card (unfolded, flashed), Settings pane + field, the entry's day in the day panel, report modes, Quick Log forms / quick sheets. Turned-off features are listed and lead to Settings → Child & features.

## v3.10.5 — 2026-12-05 · CribSheets · Apps Script v1.15

- **Fix: private notes on edit.** The edit form didn't load the row's Private Notes, so it showed blank and saving wrote an empty value over it. Now prefilled.
- **Fix: private notes when ending.** A private note typed in an "End …" form was dropped; it's now sent (appended to the existing one), locally too. Measurements sheet gets a private-notes field.
- **Quick Log hold.** Press and hold a Quick Log button = log now (snackbar undo/edit); milk / water / food open their quick sheet; detail-only kinds (milestone, incident, behaviour, temperature…) open the form with a note. Tap = form, unchanged.

## v3.10.4 — 2026-12-05 · CribSheets · Apps Script v1.15

- **Soft poops.** New consistency tag `soft` (type 5) between Formed (now types 3–4) and Loose (type 6), with its own icon and colour; everywhere the consistency chips and counts appear.

## v3.10.3 — 2026-12-05 · CribSheets · Apps Script v1.15

- **Milk around naps and bedtime, looser.** A feed belongs to the nearest nap / bedtime from 90 min before its logged start to 30 min after (was: 45 min, with fixed clock cut-offs, bedtime from 17:00). Bedtime uses the day's real bedtime; 3rd+ naps fold into Nap 2. Before the first nap's window = Morning, after bedtime + 30 min = Overnight, anything else = new **Other times** segment, so the stacked bar always sums to the day's total.

## v3.10.2 — 2026-12-05 · CribSheets · Apps Script v1.15

- **Stipend in two deposits.** Paid the following month: fixed fees on the 1st, the rest on the 15th (weekends → next weekday). Each stipend schedule entry can carry a `fixed` amount (Money settings, or "Amount changed"). The card shows both parts; deposits are tagged `fixed` / `main` in the Way column (older unlabelled deposits fill the 1st's part first). Next-stipend tile, history marks and late/short alerts work per part. No fixed amount → the whole month due by the 15th. New deposits default to the previous month.

## v3.10.1 — 2026-12-04 · CribSheets · Apps Script v1.15

- **Mixed receipts.** ADP expense types can be multi-selected (e.g. Toys + Books), stored as `toys,books` in the Type column. One receipt, counted once; split evenly in the by-type chips. Non-ADP types stay single-select.

## v3.10.0 — 2026-12-04 · CribSheets · Apps Script v1.15

- **ADP balance.** Running total on the ADP card since the placement start: received (ended months), spent with receipts, not spent → set aside in the TFSA vs not set aside yet. The current month is shown separately. Overspending in a month doesn't reduce the other months' remainder.
- **ADP report.** From the ADP card: each receipted purchase numbered (to match the receipt scans), with date, item, type and price, grouped by month with the month's allowance and remainder, then the balance. Range: since the start / this month / last month / custom. Optional list of used items without a receipt (marked not counted). Print/PDF, Copy, CSV.

## v3.9.0 — 2026-12-04 · CribSheets · Apps Script v1.15

- **Family Contact → In Person: Visits.** Visits now count as contact, in their own section next to the texts and calls: visits in range and per week, time together and average length, last and next visit, who came (Present), texts/calls between visits vs on visit days, and how calm the drop-offs and pick-ups were. A visit is a drop-off → pick-up pair, a Visit entry, or a past calendar visit with nothing logged (no length). Rows open the day. Shown only with the visits module on; never in viewer or report output beyond what already was.

## v3.8.6 — 2026-12-03 · CribSheets · Apps Script v1.15

- Tomorrow card (`renderTomorrowCard`): only the wake row stays visible (the visit time is in the title); the other rows and bedtime move into a `details.tmrest` "Rest of the day · n more", closed by default (`UI.tmrwAll` remembers it open).

## v3.8.5 — 2026-12-03 · CribSheets · Apps Script v1.15

- **ADP** (the $5 a day): `adpCounts(r)` = bought new, with a receipt. `enrichMonth().spent` and the per-type chips only count those; used (no receipt) items are summed apart (`used`) and shown as "♻️ $x used, not counted"; the claim report's well-being list only carries counted items. The card, the setting and the module now say ADP.
- Coming up (`upLists`): today's calendar visits and appointments stay in their row all day, marked `past` once over, so that row's Today page is green (`.today.has`) for the whole day. The kind counts and the folded "next" date only count what's still ahead.

## v3.8.4 — 2026-12-03 · CribSheets · Apps Script v1.15

- Filtered sections: every card with a filter button gets an amber `.fltnote` under its head while filters are active: what differs from the default (`filterDesc`: range, day type, search, hidden categories with the first three names), Change (opens the filter bar) and Clear (resets). The active funnel and its dot are amber instead of the accent colour.

## v3.8.3 — 2026-12-03 · CribSheets · Apps Script v1.15

- Given by: renames from Settings → Who feeds go to `S.feedAlias`, and "given by" names resolve only through it (`feedAlias`); visit / guest renames (`S.peopleAlias`) used to turn the bottle-giving Mom and Dad into the birth parents in Stats and on rows.
- Sleep music button: a ✕ (`data-musicoff`) dismisses it for that window, keyed by day + nap / bedtime + planned time (`sleepWindowAt`), kept in `UI.musicOff` (last 20, this device).

## v3.8.2 — 2026-12-03 · CribSheets · Apps Script v1.15

- Timeline: `showCare` defaults to on, and a settings migration (schema 5) turns it on once for existing users; care events (diaper, meds) up to 30 min long are drawn as marks at their start, with their icon.
- Settings migrations now run down the whole chain (v3 stopped before v4), and the stored schema is 5.

## v3.8.1 — 2026-12-03 · CribSheets · Apps Script v1.15

- Coming up: the first page of each row (today) is labelled "Today": green header, green ring and tint when something is on today; dashed outline, muted, when not (it was a grey "DEC" page that read like an event). The tomorrow ring no longer pulses (the animated shadow put the clipped header out of line on Android); pages get `isolation:isolate`. No second outline on a selected ringed page.

## v3.8.0 — 2026-12-02 · CribSheets · Apps Script v1.15

- **Welcome step** (`onboarding/wizard.js`, first run only): language, a short intro, "Set up for your child" (→ the usual setup, data step defaulting to Start empty) and "Take the tour" with a demo picker (newborn / 6 months + / adoption-foster) that sets `S.profile = { onboarded, trial:true, path, modules }`, loads that path's example data and starts the tour; then "What you can track", nine feature areas.
- **Exploring bar** (`#trialBar`): while `S.profile.trial` and the data is the demo, a bar at the top of the page: Tour · Set up for your child (opens setup without the welcome; finishing it clears `trial`, and age-based targets apply as for a new user).
- **Features step**: Recommended / Everything / Just the basics buttons above the module list.

## v3.7.2 — 2026-12-02 · CribSheets · Apps Script v1.15

- **Stats** view (`v-stats`, 📊, More → Just for fun) renders `funStatsHTML()` on its own; the card left the Badges page. Not shown to viewer keys.

## v3.7.1 — 2026-12-02 · CribSheets · Apps Script v1.15

- Coming up strip: a page for tomorrow gets `.tmrw` (amber header reading "Tmrw" / "Demain", amber ring with a slow pulse, tinted day; no pulse with reduced motion). Collapsed, the next-date text is amber and bold when it's tomorrow.

## v3.7.0 — 2026-12-02 · CribSheets · Apps Script v1.15

- **Badges** (`features/achievements.js`): Pearly Whites (brushings 7 → 730), Sparkle Streak (best run of days brushed twice, 3 → 100), Moo-fluencer (cow's-milk litres 1 → 250, shown once cow's milk is logged), Many Hands (distinct "given by" people), Social Butterfly (guest visits 3 → 100), It Takes a Village (distinct people present at visits and guests), Bridge Builder (drop-offs and Visit entries, Visits module), Splash Zone (baths), Storyteller (days with a day summary). New helpers `achDistinct` and `achRun`. Tooth Fairy → **Full Smile**, tiers 1 · 4 · 8 · 12 · 16 · 20.
- **Just for fun** card on Badges (`funStatsHTML`): all-time totals, records with their dates (best full-day routine score, longest nap, longest night, most entries / diapers / meals in a day, biggest milk day), entries per logger with their top three kinds, and bottles per giver.

## v3.6.2 — 2026-12-02 · CribSheets · Apps Script v1.15

- `todayState().sleepNow` also takes a sleep whose start has passed and whose end is still ahead (logged in advance), not only a sleep with no end. The status card, headline and nap guidance used to call her awake since the previous nap.

## v3.6.1 — 2026-12-02 · CribSheets · Apps Script v1.15

- Log form: the category tiles and list leave out the nursing and pumping categories unless `breastOn()` (Newborn feeding on, or a breast / mixed profile off the placement path), so the Milk tiles on the adoption path no longer offer Breastfeed and Pump.
- Home summary chips (`.m2chip`) share the row (`flex:1 1 0`, at least 78 px each) instead of keeping a fixed 92 px; with more chips than fit, the row still scrolls.

## v3.6.0 — 2026-12-02 · CribSheets · Apps Script v1.15 (no script change: the Given By column is added on first save)

- **Milk type** (`features/feeding-extras.js`): formula / breast milk / cow's milk pills on the Milk sheet, the bottle row of the Feed sheet and the full form for milk-kind entries; saved as a tag (`formula`, `breast-milk`, `cow-milk`), last choice remembered on the device (`S.lastMilkType`). Breast milk only shows with the Newborn feeding module on, or a breast / mixed feeding profile off the placement path.
- **Given by**: a new **Given By** column (aliases Fed By / Donné par), pills from `S.feeders` (Mom, Dad by default; "＋ Someone else" adds), last choice remembered (`S.lastFeeder`), managed in Settings → General → Who feeds (renames follow `S.peopleAlias`). Rows show "🐄 Cow's milk · 🤲 Dad".
- **Feeding → Daily milk**: under the chart, the last 7 days' mix by type (share of volume, with "not noted") and bottles per giver.
- **🪥 Brush Teeth** category (kind `brush`, group Care) and a one-tap Quick Log button (Teeth module). **Health → Teeth → Oral hygiene**: today's count, days brushed this week, days twice, streak, a 14-day strip, last brushing, the first cow's-milk date, a "Brushed now" button. The usual forgotten-entry nudge picks brushing up once it's a daily habit.

## v3.5.2 — 2026-12-02 · CribSheets · Apps Script v1.15

- **Meal → Food** on the home tile, the Quick Log button and its sheet title (FR: Nourriture). Categories (Breakfast, Lunch, Snack, Dinner) are unchanged.
- Quick Log presets **Visit** (`Visit`, start → end) and **Home visit** (`Home Visit`) in Visits & family (Visits module), so a visit logged as one entry, or a worker's visit at home, can carry who was there. Both were categories already, but only reachable by typing the category.

## v3.5.1 — 2026-12-02 · CribSheets · Apps Script v1.15

- `m.visit` (day metrics) is true for a logged Visit, a drop-off / pick-up Handover, or a visit on the synced calendar (`plannedVisit`); `visitStart` is the earliest of the Visit start, the drop-off and the calendar start. Days logged only with handovers used to miss the Visit tag on the routine-score calendar and the post-visit day counting.

## v3.5.0 — 2026-12-01 · CribSheets · Apps Script v1.15

- **Bath nights vs other nights** (`bathNightsHTML`, Feeding → Bath cadence): days with an evening bath (from 15:00) against the other days in range (today left out): bedtime effort (routine → asleep), time awake that night, share of unbroken nights (≤ 10 min awake); better / worse in green / red past small thresholds, a one-line verdict, and a note when there are few bath nights.
- **Daily Milk Intake**: feeding-occasion colours run morning → night across hues (dark: #fcd34d, #5eead4, #38bdf8, #818cf8, #c084fc; light: deeper versions) instead of five close blues, with a thin panel-coloured line between stacked segments. The target band is still shaded behind, but its top and bottom are dashed lines drawn over the bars, and its label is a legend entry instead of text inside the plot. Milk-by-hour uses the same colours.
- **Phones, folded sections**: cards in the analysis views start open (`UI.m2open[key] ?? true`); folding one is remembered as before. A "Fold all to their takeaways" / "Open all" link sits at the top of each of those views.

## v3.4.4 — 2026-12-01 · CribSheets · Apps Script v1.15

- Forgotten-entry nudge (`nudgeCallouts`): naps are grouped by kind, not by category, so a day with only car naps no longer says "No Sleep - Nap logged yet today". Meals still go by name (Lunch, Dinner…).

## v3.4.3 — 2026-12-01 · CribSheets · Apps Script v1.15

- The theme is set by a tiny inline script at the top of `<head>` (reads the saved Theme; Auto follows the device), before the chart libraries and the app load. The page used to start as `data-theme="light"` until the app script ran, so dark mode flashed light on every reload and update.

## v3.4.2 — 2026-12-01 · CribSheets · Apps Script v1.15

- **Health & Growth tabs** (`next/health-tabs.js`): a tab bar over the view (Milestones, Growth, Health, Teeth, Meds, Vaccines, Care, All); tabs for switched-off modules are left out. One section at a time, full width; on phones the shown card isn't folded. `UI.healthTab` remembers the choice.

## v3.4.1 — 2026-12-01 · CribSheets · Apps Script v1.15

- **Visits vs guests**: two people groups. Visits (`handover`, `visit`, `homevisit`: the placement process) use `S.people` (defaults Mom, Dad, Grandma, Social worker 1–2, Educator 1–2); guests (`guest`: family and friends, any path) use `S.guests` (defaults Grandma, Grandpa, plus anyone already noted on a guest entry). "＋ Someone else" adds to the form's own group. Settings → General has a block for each (visits only with the Visits module).
- **📍 Where** for guests: single-choice pills (our home / their place / elsewhere) saved as a tag (`at-home`, `at-their-place`, `elsewhere`) and shown on the row.
- **Patterns → Guests** card (all paths): per guest, and per place, against the other guest days: that night awake, next-day score, difficult reactions. The visits "Who was there" table counts visit entries only.
- Viewer keys: the Present column is visible like Notes; a key set to leave out the Guest category leaves out guest attendance and places with it.

## v3.4.0 — 2026-12-01 · CribSheets · Apps Script v1.15 (no script change: the new column is added on first save)

- **Who was there** (`features/visit-people.js`): Handover, Visit, Guest and Home Visit entries get people pills in the full form, saved as names in a new **Present** column (parsed as `e.present`; header aliases Attendance / Who was there / Présents). The list is `S.people` (synced through Config); defaults Mom, Dad, Grandma, Grandpa, Social worker 1–2, Educator 1–2 (French equivalents); most-used people first. "＋ Someone else" adds a pill on the spot. Settings → General → **People at visits** renames (kept as `S.peopleAlias` so past entries follow), adds and removes.
- **Drop-off + pick-up = one visit**: each drop-off pairs with the next pick-up within 12 h (`VPAIR`). Today's list and the day drawer show one row (pick-up time as a link to edit it, visit length, state at drop-off → pick-up, people); the timeline and the phone day view draw a line between them. While a drop-off is open, Quick Log shows a live **Pick-up** button (prefilled with the same people) instead of Drop-off / Pick-up. Data stays as two rows, so past visits merge without changing the Sheet.
- **Patterns → Visits → Who was there**: for each person, their days (visit or guest) against the other days with someone there: that night awake, next-day score, difficult reactions (day + next), upset at pick-up; worse / better in red / green past a small threshold.
- Note: the Present column is an ordinary column, so a viewer key (caseworker) sees it like the Notes.

## v3.3.3 — 2026-12-01 · CribSheets · Apps Script v1.15

- Settings → Display → **Story page turns** slider (`S.storyTurn`, 1 Gentle … 5 Quick, default 3 = 3.3.2's feel). It sets how far the finger drags for a full turn (100 % → 42 % of the page), when a swipe takes (40 % → 10 %), the flick speed, and the turn's length (720 → 210 ms). Shown once there are day summaries.

## v3.3.2 — 2026-12-01 · CribSheets · Apps Script v1.15

- Story page turns: turning forward redraws the book under the finger, and the touch's element left the page, so `touchmove` / `touchend` never reached the book (the page lifted and stuck until a second swipe). The move / end listeners now sit on the touched element itself.
- More responsive: the page follows the finger faster (60 % of the page width is a full turn), commits past 18 % or on a flick (velocity from the last move, ignored after 120 ms still), and falls back on a flick the other way. Turn 320 ms.
- 🔖 Bookmark: the page you're on is kept on the device (`S.storyMark`); reopening the book goes there, and a ribbon marks it (it moves when you leave the book).
- Phones: the page height is measured to fit between the title bar and the bottom bar, and the page doesn't scroll in the story view.

## v3.3.1 — 2026-12-01 · CribSheets · Apps Script v1.15

- **Page turns** in the story so far (`flipSetup` in `next/story.js`): a 3D sheet (front and back faces, `rotateY` around the spine, a shade that deepens mid-turn) laid over the book. Facing pages on a computer: the right page turns over to become the new left page (and back). One page on a phone: the page turns away to the left, or the previous one comes back over it.
- Swiping drives the turn with your finger (`touch-action: pan-y` keeps vertical scrolling); past a third or a flick completes it, otherwise it falls back. Tapping the outer 28 % of the page turns it; buttons and links inside the page still work. Keys and the ‹ › buttons (computer) animate the same way. Reduced motion: instant turns as before.
- Phones: no ‹ › buttons; the page is 40 px taller.

## v3.3.0 — 2026-12-01 · CribSheets · Apps Script v1.15

- **Growth checks** (`features/growth-check.js`): `measDrift` flags a value out of line with its neighbours (the worst one is taken out first, so a typo doesn't make its neighbours look wrong) or a jump / drop too big for the days between (per-day growth and noise limits for weight, length and head). Flagged values are red triangles on the chart and red rows in the table, with a list above it: **Yes, fix it** (writes the suggested value to that row, with undo), **Edit**, **It's right** (remembered).
- **Did you mean…?** (`measSuggest`): one wrong / extra / swapped digit, a slipped decimal, or the other unit, whichever lands in range closest to the expected value.
- **Before saving** (`measSanity`): impossible for the age (beyond ±4 SD of the WHO curve, or human limits past 2 years / without a birth date) or out of line → the Measurements sheet and the full form stop with: use the fix, change it, or save anyway.
- Tap a point on the growth chart → its row scrolls into view and flashes.
- `openDrawer` on a day outside the tracked days opens the entry to edit (it used to close silently).

## v3.2.3 — 2026-12-01 · CribSheets · Apps Script v1.15

- Measurements: swiping up on the sheet opened the full log form with **Milk** (the fallback for sheets without a full form) and lost the typed values. Swipe-up now only works on sheets that have a full form (diaper, milk, water, meal, meds, feed); Measurements and the money forms ignore it.
- Sheets and dialogs: everything below the topmost open layer is made `inert`, so a tap can't reach a hidden button (Quick Log's Milk behind the Measurements sheet, once the phone keyboard had scrolled the page). The page behind a mini sheet no longer scrolls either.

## v3.2.2 — 2026-12-01 · CribSheets · Apps Script v1.15

- Log form: the Category field is a row of big tiles for the same family as the current entry (diaper: Wet / Poop / Wet + poop; meals; sleeps; health…) instead of a text box with a list. On phones this stops the keyboard popping up and the text getting selected. **Other…** brings back the text box for a custom category.

## v3.2.1 — 2026-12-01 · CribSheets · Apps Script v1.15

- **Duplicate summary bars in the Day timeline.** Changing day updates the day card in place, but the summary bar was inserted again each time; the old bar is now removed first (same guard in the drawer).

## v3.2.0 — 2026-11-30 · CribSheets · Apps Script v1.15

- **Distance lookup** (script v1.15): `setRegion('ca')` and `setAlternatives(true)`; returns the matched start / end addresses and up to 3 routes (Google's recommended first). The trip form shows the match and route chips; v1.14-era cached pairs are dropped once (`distV`). `REQUIRED_SCRIPT` 1.15.
- **Automatic visit trips** (`autoTrips`): `S.money.autoVisit {on, to, from}`; one round trip per visit day (`DAYS.visit` or a planned calendar visit) with id `auto-YYYY-MM-DD`, so phones don't duplicate and deletions stick; waits for a known distance (alert otherwise).
- **Claim cycle**: due the 15th of the next month (`claimDue`, `claimMonths`); alerts before / after; the mileage card shows what's due; the claim report opens on the oldest month to claim.

## v3.1.0 — 2026-11-30 · CribSheets · Apps Script v1.14

- **Item source** for expenses (`EXP_SRC`: new / used / donated, stored in the Money tab's Way column — no script change). Donated items are excluded from spending (`isDonated`); used items count. New categories: shoes, crafts, music, outdoor, keepsakes; basic care relabelled.
- **Month-end tally** (`enrichOpen`, `monthEndHTML`): new record kind `tfsa` (amount, For = month, Claimed = transferred date). `enrichMonth` adds `tfsa`, `settled`, `ended`; the alert now asks to log what's missing or set the rest aside; `tfsaTotals` + “to transfer” alert.
- **Claim report**: well-being table has a Receipt column and TFSA rows.
- **Next stipend tile** (`nextStipTileHTML`).

## v3.0.6 — 2026-11-30 · CribSheets · Apps Script v1.14

- **Settings fields lost focus on phones.** The keyboard resizes the window, and the resize handler re-placed the open section (moving DOM nodes blurs the input). `placeSetPane` now returns early when the section is already in place, and the resize handler skips while a field in Settings has focus.
- **QPIP gross per week** field restored (`weekly`): when filled it wins over the salary estimate; its placeholder shows the salary-based figure.

## v3.0.5 — 2026-11-30 · CribSheets · Apps Script v1.14

- **QPIP salary estimate.** Per parent `salary` and `pct` (default 75); gross = min(salary, maximum insurable earnings of the leave's first year: 2024 $94,000, 2025 $98,000, 2026 $103,000) ÷ 52 × rate (`qpipGross`); approximate net after Québec and federal withholding with basic personal credits and the Québec abatement, 2026 brackets (`qpipNetEst`). Used for the estimate until real deposits give a net per week. The typed weekly amount is replaced.
- **Stipend schedule fixed and prorated.** Schedule rows now have ids (`stipRows`): rows were rendered from the filtered list but edited by index in the unfiltered one, so new rows never appeared and a date edit could hit another row. `placedDays` (placement start `since` and new optional end `until`) prorates `stipExpected` and the $5-a-day target; `stipPayDate` = 1st of the next month (Mon if a weekend); alerts 3 days after it; deposits default to the previous month when logged by the 15th.
- **Leave-week grid keeps its place.** A tap toggles only that cell (class + count) instead of redrawing the sheet; any other redraw of the same form restores the sheet's and grid's scroll; the grid opens scrolled to the current week.

## v3.0.4 — 2026-11-30 · CribSheets · Apps Script v1.14

- **Settings → 💰 Money** (`setPane === 'money'`, `moneySetPaneHTML`): the money settings move into Settings; handlers split into `wireMoneySettings(box)` used by both the Settings pane and the sheet; ⚙ in Money opens it; leave weeks open the week grid on top (the mini sheet now sits before dialogs in the Back order).
- **Back folds the open Settings section** on phones (`setFold`), keeping its row at the top (temporary space below the list so rows near the end can reach the top); a second Back closes Settings.
- Money date fields skip the global clear-✕ (`data-cx`).

## v3.0.3 — 2026-11-30 · CribSheets · Apps Script v1.14

- **Tooth chart: tap for the usual age.** The usual eruption range was only in an SVG `<title>` (hover). First tap now selects the tooth (`TOOTH_SEL`, highlighted) and shows a card above the list: name, usual age, how the child's age compares (or when it came in); second tap or the card's button logs it (or opens its day).
- **Tags in Health** (milestone rows, diaper notes) go through `tagL`.

## v3.0.2 — 2026-11-30 · CribSheets · Apps Script v1.14

- **Hold ＋ Log on phones.** The bottom bar now blocks text selection, the touch callout and `contextmenu` on ＋, so Android's long-press menu no longer wins; the hold fires at 420 ms (before the system's ~500 ms), fills the ＋ while held, and cancels on pointer cancel / leave / a 12 px move.

## v3.0.1 — 2026-11-30 · CribSheets · Apps Script v1.14

- **Measurements sheet units.** Value fields were `inputmode="decimal"` (number pad, no letters on Android); now the full keyboard plus kg / lb and cm / in toggles per measure (`S.measUnits`, per device). A bare number is saved with the picked unit (`measWithUnit`), a typed unit wins.

## v3.0.0 — 2026-11-30 · CribSheets · Apps Script v1.14

**💰 Money** (spec: *V9 spec — money* in the project). New files `src/features/money-data.js` (records, sync, sums) and `src/features/money.js` (section, sheets, week grid, claim report); view `money`, nav group Money; modules `money` (all paths) and `placementMoney` (placement path by default). Never to viewer keys or reports.

- **Records** in a new **Money** Sheet tab (`ID, Kind, Date, Amount, Type, Who, For, From, To, Km, Way, Note, Child, Claim, Claimed, Updated At, By, Deleted`), merged by ID (newer `Updated At` wins, tombstones), pushed 0.9 s after a change; kept on the device until the script is v1.14. Kinds: expense, trip, stipend, qpip, income.
- **Settings** in `S.money` (Config-synced): per-day amount, placement date, rate per km, places (+ home), cached distances, stipend schedule, parents with leave weeks.
- **$5 a day**: `enrichMonth` (target = per-day × counted days, pace to date, left per day incl. today, by type, 6-month history).
- **Mileage**: place tiles or another address; `action:'distance'` → `Maps.newDirectionFinder()` driving km (cached 6 h in the script, remembered per pair in settings); one way / round trip; purpose chips from that day's planned visits, appointments and log.
- **Claim report**: period, unclaimed only, optional $5-a-day list; print (print-only CSS), copy text, CSV (UTF-8 BOM); mark as claimed (with Undo).
- **Stipend**: schedule with from-dates; a deposit can set the new baseline from its month.
- **QPIP**: Sunday weeks per parent on a grid or by range; deposits matched to the oldest unpaid week (more if history says so); paid / waiting / coming; net per week from actual deposits; optional weekly estimate (or from salary × %).
- **Trends**: monthly in / out / net chart; alerts (behind on $5 a day, last month short, stipend missing or short except the placement's first month, QPIP week unpaid after 2 weeks).
- **Apps Script v1.14**: GET `money` (not to viewers), POST `money` (merge) and `distance`. `REQUIRED_SCRIPT` 1.14.

## v2.9.8 — 2026-11-30 · CribSheets · Apps Script v1.13

- **📏 Measurements sheet** (`openMeasure`, mini sheet kind `measure`). Replaces the Weight / Length presets (Head Circumference had none): toggle tiles for Weight / Height / Head Circumference (last picks in `S.lastMeasures`), a value field per pick, date (max today), notes; Save appends one all-day row per measure with a single snackbar Undo. `＋ Past measurement` opens it with the Growth tab's measure.
- **Units.** Typed units always win (`parseMeasure`); French `po` / `pouces` added for inches.

## v2.9.7 — 2026-11-30 · CribSheets · Apps Script v1.13

- **📖 The story so far** (`src/next/story.js`, view `story`, shown when there are summaries and never to viewer keys). Cover, contents, chapters = Mon–Sun weeks, each day on a new page; pagination with CSS columns measured off-screen at the current page size (rebuilt on resize / language), facing pages ≥ 860 px. Arrows, swipe, ← → / PgUp PgDn, chapter menu, TOC links, `openStoryAt(D)` from the summary bar. Texts load ~12 pages ahead via `op:'get'` (≤ 10 dates per call, `lang` = app language, so French arrives two per call from the script); no script change.
- **Summaries in search.** First search loads every summary once per session (`sumLoadAll`, English, no translation budget); `visibleDays` keeps a day whose summary matches; its summary bar shows the match.
- **Tags in French.** New `src/features/tags-i18n.js`: `TAG_FR` covers the whole schema vocabulary (section 4 + check-in keys/values + family-contact words) and common foods; `tagL()` renders `key=a+b` as “key: a, b”. Unknown tags (hyphens → spaces) go through the `translate` action with notes (`ensureTranslations`, `trBackfill`) and are cached in Translations; medication names (`S.meds`, Meds rows) are never translated. Used in timeline chips (original as tooltip), milestones, reports, doctor behaviour list, duplicates, last-feed side, contact topics.
- **Bilingual search.** `qMatch` → `qMatchAny`: notes, their cached translations in either direction, tags, their French names and translations.

## v2.9.6 — 2026-11-30 · CribSheets · Apps Script v1.13

- **Score pill back on phones.** `#scorePill` was hidden ≤ 720 px since v2.1 (moved to a Home chip); it now shows in the phone header's status row again. `#syncInfo` stays hidden there.

## v2.9.5 — 2026-11-30 · CribSheets · Apps Script v1.13

- **Branding.** The header and tab always show `APP_NAME`. A custom `S.title` is shown as `#appSub` (muted, after a divider, hidden ≤ 720 px) and appended to the tab title (`CribSheets · <title>`); reports still use it. The setup wizard and the child-name field no longer auto-set “<Name>'s Routine”. Settings label renamed to *Subtitle (optional)*.
- **Language on a computer.** With the sidebar (≥ 1100 px), EN | FR is pinned to the bottom of the sidebar (`.tablang`) and More's footer is hidden; narrower layouts keep the More footer.
- **Report beside the sidebar.** `#report` starts at `--sidew` on computers; clicking a sidebar section closes it. Language changes re-render it.
- **Collapsible sidebar.** « / » toggle (`S.navMini`, per device): 64 px icons-only, group headers become dividers, EN | FR stacks; tab names as tooltips.
- **Doctor questions checklist + Gemini prompt.** Lines starting with -, *, •, [ ], ☐ or 1. / 1) print as tickable checkboxes (indented continuation lines join the item). *✨ Copy prompt for Gemini* (`docQuestionsPrompt`) packs the rendered summary, asks Gemini to interview the parent for 3–6 topics, and fixes the output to a "- " list in the report's language.
- **Translate all past notes.** `trBackfill` sends every untranslated note (both directions) 40 per `translate` call — no script change (v1.10 action). Stops at Google's daily quota with a "tap again tomorrow" message; skipped texts are cached so they aren't re-asked.

## v2.9.4 — 2026-11-30 · CribSheets · Apps Script v1.13

- **Trend baseline: “New routine since”.** A per-child date (Config-synced `trendFrom`) set from *Routine changed?* on the Today trend banner or the Routine tab. Baseline days before it are dropped (also from the fewer-naps check); with a date set the baseline needs 5 days instead of 7, and the Routine tab shows how many more are needed. *Use all days again* clears it.
- **Music button timing.** Window is 45 min before a planned nap/bedtime until she's down, up to 2 h late (was ±30 min). When nap and bedtime windows overlap, the closer one wins; a nap logged late closes its window.

## v2.9.3 — 2026-11-30 · CribSheets · Apps Script v1.13

- **Language switch moved to More.** EN | FR is pinned to the bottom of the More (“All sections”) sheet on all screen sizes, like a website footer; the header switch is gone. Settings keeps its picker; both stay in step.
- **Day summaries safety net.** Summaries saved while the script was older than v1.13 stay on the device (never pruned), the import screen warns about it, and after the script update they're sent in batches with `putMany`, skipping days the Sheet already has. The import toast says whether they went to the Sheet or stayed on the device.

## v2.9.2 — 2026-11-29 · CribSheets · Apps Script v1.13

- **Import feedback:** choosing files shows *✓ 26 files chosen (184 KB): Day 1 - November 4th.json, …, and 23 more* with a note that they're only read on the device; Next becomes *Next (26 files)* and is disabled while reading, with *Reading n of 26…* progress.

## v2.9.1 — 2026-11-29 · CribSheets · Apps Script v1.13

- **Fix — Keep imports dated by last edit.** Headings without a year (“November 4th - Day 1”, a Keep title “Day 1 - November 4th”) weren't recognised, so the importer fell back to the note's *last edited* time (26 notes collapsed onto the 4 days of the Gemini clean-up). Now: dates without a year are read (“November 4th”, “Nov 4”, “4 novembre”, ordinals), the year being the most recent one not after when the note was written (Keep's created time, or today); the first *two* lines are checked (Keep title, then the heading inside); every candidate in a line is tried (“Day 2 - November 5th” no longer stops at “Day 2”); the fallback for undated notes is the created time, not last edited.
- **Pasted text** splits only where a date opens the line, optionally after “Day 3 -” or a weekday.
- Tests: the reported Keep notes, pasted splitting.

## v2.9.0 — 2026-11-29 · CribSheets · Apps Script v1.13

**Day summaries** (`src/next/day-summaries.js`): one long caregiver write-up per day, beside the Daily Log rather than in it.

- **Where:** a `📝 Day summary` / `＋ 📝 Add a day summary` button and `📋 Copy for AI` under the date in Timeline's day view and at the top of the day panel. The day view now reaches back to the earliest summary even before the first logged day (`dvFirstDay`). Settings → Data → *Import day summaries (Google Keep)…*.
- **Reading:** paragraphs; a short first line of a paragraph, a `# heading`, a line ending in `:`, an all-caps line or a fully bold line shows as a heading; `**bold**` and `- bullets` are kept. In French, the French copy is shown with *Original (English)* one tap away.
- **Date check:** the first line (“November 28, 2026 — Daily Log Summary”, “Fri, Nov 28 2026”, “28 novembre 2026”, “2026-11-28”) is read; if it names another day, Save offers *Save it under Nov 27* or *Keep it on this day*. One per day: saving again replaces.
- **Import:** Google Takeout .zip read in the browser (stored or deflated entries via `DecompressionStream`; a note's .json is used over its .html; notes in the bin skipped), Keep .json / .html files, text files, or pasted text split at each date line. One per day (the longest wins); a note with no date line is listed unticked with Keep's date; existing days are marked *replaces*. Saved 12 at a time.
- **Copy for AI** (`daySumAIText`): the day's existing log text (entries, plan, totals, routine score) with an instruction to blend it with the write-up (the write-up is the main source: keep every detail, order by the log's times, flag disagreements, invent nothing; summary first), followed by the full write-up. Today's 📋 Copy for AI includes today's write-up when there is one.
- **Storage:** Apps Script v1.13 adds a `Day Summaries` tab (Date, Text, Text FR, Words, Updated At, By; plain text). GET sends only the list of dates (+ words, updated, has-French) to the family; `daysum` POST: `get` (French made on demand, two per call, for bulk imports), `put` (translated to French at once, paragraph-chunked under Google Translate's limit), `putMany` (bulk, no translation), `delete`. On the device: the 40 most recently opened texts are cached (all of them when there's no Sheet). Never for viewer keys or reports.
- Tests: 27 smoke checks (EN/FR: add, date mismatch, read-back, Copy for AI, one per day, Takeout zip + paste import, Sheet mock with fetch-on-open and French, saving, viewer keys) and an Apps Script test.

## v2.8.5 — 2026-11-29 · CribSheets · Apps Script v1.12

- **Tap = full form, hold = quick** (swapped from 2.8.4, as asked). A tap on a Home tile or big action button calls `fullForm()`: the tile's category or the action in the full Quick Log form with time and notes (ending a sleep opens that sleep's own row with End Time filled in; breastfeeding side switch / end stays immediate). Holding ~0.5 s (fill shows progress, moving cancels) calls `quickNow()`: big buttons log now as before; tiles open their quick sheet (When row, big choices).
- **Tour:** a *Tap or hold* step on phones; the language step points at the EN | FR switch in the header (it was still describing More).
- Tests: tile and big-button taps open the full form; holds use a `hold()` helper (356 checks).

## v2.8.4 — 2026-11-29 · CribSheets · Apps Script v1.12

- **When row on the quick sheets** (`m2When`): Now · −5m · −15m · −30m · −1h · a time input. Sets the entry's Date and Start Time (a picked time later than now means yesterday; before midnight wraps to the previous date). Carried into the full form by *Time, notes & more* / swipe up, and used by ✓ Given in the Meds sheet (`giveMed(i, at)`).
- **Hold for details** (`holdDetail`): holding a Home tile or a big action button for ~0.5 s (a fill shows the progress; moving the finger cancels) opens the full form instead of logging: the tile's category with its presets; *Start nap* / *Bedtime* / *Night waking* as a new entry at now; *Woke up* / *Back asleep* / *Up for the day* open the running sleep's own row with End Time filled in, so ending still updates that row rather than adding one.
- **Fix — meds still “due” after logging:** `medDoses()` only counted Meds rows whose notes/tags contained the medicine's name. A Meds row that names none of the configured medicines now checks off the open dose closest in time (`loose`).
- Tests: When row (preset and picked time, carried into the form), hold to open the form without logging, unnamed meds entry, Given at a chosen time (EN/FR).

## v2.8.3 — 2026-11-29 · CribSheets · Apps Script v1.12

- **Water icon 💧 → 🚰** (category colour unchanged), so it no longer matches wet diapers: the `Water` category, the Quick Log button and amount sheet, the Home tile, Today's “Water so far” and the Hydration Station badge. Wet diapers keep 💧.

## v2.8.2 — 2026-11-29 · CribSheets · Apps Script v1.12

- **Fix — Edit left the info panel on top of the form.** `openEdit()` now closes whatever the entry was opened from (the day view's info sheet `#m2sheet`, the day panel `#drawer`, any open dialog) before showing the form. The day view's info sheet also offers Edit on your own just-logged entries with example data (it uses `editBlock()` instead of a blanket demo check).
- Tests: Edit from the info sheet and from the day panel.

## v2.8.1 — 2026-11-29 · CribSheets · Apps Script v1.12

- **Fix — Undo bar → Edit did nothing on a live Sheet.** Once the new row had been sent, the entry was looked up among loaded entries before the app had reloaded the Sheet, found nothing and stopped silently. Edit now shows *Opening…*, waits for the reload already running (or starts one) and opens the row, or says where to edit it if it still can't be found.
- **Fix — with example data**, Edit was blocked by the “example data can't be edited” check before the “your own unsent entry is fine” check; the order is swapped.
- **Tapping the bar's message** opens Edit when there's something to edit (Undo stays a button; a flick up still dismisses).
- Tests: live Sheet with a slow reload (mock script), example data.

## v2.8.0 — 2026-11-29 · CribSheets · Apps Script v1.12

**The app is now called CribSheets, and the mobile-first redesign (Baby Next, 2.0–2.7.8) is the app.** `main` moved forward to the `redesign` branch; work continues on `main`.

- **One place for the name:** `APP_NAME` (and `APP_TAGLINE`, `APP_OLD_NAMES`) in `src/core/version.js`. `{{APP_NAME}}` in the page shell is stamped by the build, which also rewrites the name in `manifest.webmanifest` (name and short name), `sw.js`, the `Code.gs` header and the README heading. The build fails if an old name is still in the page outside `APP_OLD_NAMES` and the changelog. A future rename = one line.
- **Where it shows:** header and browser tab (unless the family set their own Dashboard title; an old default title counts as unset), Home Screen name, the welcome step (*Welcome to CribSheets* + tagline *The baby log that spots the patterns*), About / version tooltip / support info, the share sheet, and a *Prepared with CribSheets · date* footer on the summary and doctor reports. Brand name not translated. A little of the verb in English: the empty Today hint (*Cribsheet the first feed or nap*) and the wizard's last button (*Start cribsheeting*).
- **Storage on the app's URL:** keeps its own `bld.*` storage (offline queue, drafts, settings carry on). On first launch it copies, once, what only lived on the staging copy: the family trees (if the app has none) and the redesign's display choices (`fromNext` marker). The staging copy (`tools/deploy-next.sh` → baby-dashboard-next, now *CribSheets Next*) still works in its own `bld2.*` space; the script flips `NEXT_BUILD`, title, manifest name, favicon badge and cache.
- **Offline cache renamed** `cribsheets-v1` so phones fetch the new page.
- Users on main 1.48 will be asked for Apps Script v1.12 (adds the family-tree tabs; everything else unchanged).

## v2.7.8 — 2026-11-29 · Baby Next · Apps Script v1.12

- **Settings ⓘ placement:** a long explanation's ⓘ now goes to the right end of its section title (the nearest `h4` above it) when that title doesn't already have one; otherwise it sits at the top-right of the row it explains (top-aligned, not centred on the box). Field-level ⓘ on a label line is unchanged. Boxes keep their full width.

## v2.7.7 — 2026-11-29 · Baby Next · Apps Script v1.12

- **EN | FR switch in the header**, right before the settings cog, on every screen size (it used to be tucked into More as “Français / English”). Both halves are shown; the active language is highlighted. Settings → General keeps its language picker, and both stay in step (`paintLang()`).
- Fix: the header language button was never set at start-up (the line had ended up inside a comment); it now reflects the saved language from the first paint.
- Tests: toggle placement, switching, sync with Settings, removed from More.

## v2.7.6 — 2026-11-29 · Baby Next · Apps Script v1.12

- **Family tree — sibling order:** siblings (and children under a couple) read eldest → youngest left to right on both halves. Blocks are built outward from the centre, so on the left half they're laid youngest-first; the person on the child's line is still pulled to the end nearest the centre (e.g. *Suzanne · Louise · Jocelyne · Carole · Robert · Hélène* on the left, *Leon · Hartley · Murray · Marvin* on the right). The child's own siblings: older on the left, younger on the right. Ties (no birth date or order) keep the order they were entered in; unknown dates come after known ones.
- Tests: reading order on both sides (79 family checks).

## v2.7.5 — 2026-11-29 · Baby Next · Apps Script v1.12

- **The Undo / Edit snackbar moved to the top** (below the safe area on phones, 16 px from the top on wider screens), sliding down instead of up. It covered the bottom bar, the next Quick Log sheet and the family tree's person panel. A flick upward dismisses it (a pending “end” is saved, as when it times out).
- Tests: the snackbar sits at the top clear of the family panel and bottom bar; flicking it up dismisses it (77 family checks).

## v2.7.4 — 2026-11-28 · Baby Next · Apps Script v1.12

- **Family tree:** divorced / separated partner lines are dotted (round dots, slightly thicker). An **ex who married in** (no parents in that tree, and every partnership in it ended) gets a dotted card border; blood relatives who divorced keep a solid card. **Deceased** people are grey (fill, border, name and the ♀/♂ dimmed) instead of tinted. A **same-sex couple** (both sexes set and equal) gets a small 🏳️‍🌈 in the bottom-right corner of both cards.
- Tests: ex and deceased styling, dotted divorce lines, rainbow flag only on same-sex couples (72 family checks).

## v2.7.3 — 2026-11-28 · Baby Next · Apps Script v1.12

- **Family tree — 🎂 Ages toggle** (remembered on the device, `UI.famAge`): cards and list rows show ages instead of birth years. From *YYYY-MM*, the age in whole years (to the month); from a year only, *≈* the year difference; under 2, in months; if deceased with a year, *✝ at ≈n*. The person panel shows *born 1958-03 (age 68)*. On narrow phones the Import button drops its label to make room.
- Tests: age rules (month, year only, months under 2, age at death), the toggle on the cards and back (67 family checks).

## v2.7.2 — 2026-11-28 · Baby Next · Apps Script v1.12

- **Fix — the family tree's edit / add / import form couldn't be closed.** It was created after start-up, so its ✕ and Cancel had no handler and the Back button didn't know about it. The form (`#mFam`) is now part of the page like the other dialogs; ✕, Cancel and Back close it and leave you on the tree.
- **♀ / ♂ on the cards** (top-left, pink / blue, larger when zoomed out), in the person panel and in list mode, when the sex is set.
- Tests: ✕, Cancel and Back close the form; symbols shown only when known (61 family checks).

## v2.7.1 — 2026-11-28 · Baby Next · Apps Script v1.12

- **Family tree layout rebuilt around the child** (replaces the generic layered layout, which crossed lines and scattered siblings):
  - The child at the centre; one parent (father, or the first) on the left and the other on the right, each side laid out outward and mirrored. Everything on a parent's side stays on that half.
  - Close family hugs the centre: grandparents directly above the parents (the inner grandparent never further in than the parent), the parents' siblings beside them (gap 30 px), their children — the first cousins — on the child's row; the child's own siblings either side of it; a parent's other partners and those children next to that parent.
  - Each ancestor couple: the outer partner (father on the left, mother on the right) has their siblings right next to them and their own parents above; the inner partner's family is placed beyond everything already on that side, raised to the top row, so the line from their parents runs above the tree and drops straight down. Branches are separated by 64 px.
  - Siblings eldest first from the core outward (birth date, then the *order among siblings* field). Someone with two partners sits between them (an ex or the earliest on the inner side), each couple's children under it; a third partner gets an arc.
  - Blocks are packed by row contours, so the tree breathes without overlapping; anyone the structure doesn't reach (an in-law's relatives, loose people) is placed next to whoever they're linked to.
- Fix: kid groups of a second partnership could overlap the first's.
- Tests: sides (left/right), grandparents' row, aunt beside the parent, cousin on the child's row, no vertical line through a card (53 family checks).

## v2.7.0 — 2026-11-28 · Baby Next · Apps Script v1.12 (V8: family trees)

- **Family tree 🌳** (new section, module `familyTree`, on by default; under Placement for the placement path, Just for fun otherwise). Spec: `docs/V8-spec-family-tree.md`.
  - **Two separate trees**, *Our family* and *Birth family*, each with its own colour scheme (accent purple / teal), never drawn together. The child is one person shared by both (`tree: 'both'`).
  - **Switching** with the big segmented control (tap, or drag its thumb): the child keeps its exact screen spot while the old tree slides out and the new one comes in.
  - **Canvas:** one-finger pan, pinch-zoom, wheel zoom, double-tap to fit, ＋/−/⤢ buttons. Below 55 % zoom cards show initials. A mini-map (tap or drag it) and a ⌖ button to come back to the child.
  - **Colour fades with distance from the child**, counted in family steps (parent, child or partner = 1), over 7 shades. Only fills and lines fade; names keep full contrast.
  - **Layout:** generations from the child (BFS), partners side by side (someone with several partners sits in the middle; non-adjacent partners get an arc), children hang from their parents' couple. Ordering uses barycentre sweeps; x uses least-squares placement with minimum gaps (pool-adjacent-violators) alternating top-down and bottom-up. Divorced/separated lines are dashed; foster/adoptive drops are dashed, step drops dotted; non-birth links carry a small badge.
  - **Fold** any branch with its − button (shows +n); the child's own line never folds.
  - **Relations** worked out from the links: parent (with kind), sibling (full / half / step), grandparents, aunts and uncles (incl. by marriage), cousins, nieces and nephews, in-laws, step-parents and stepchildren, great-aunts/uncles, parents' cousins… EN/FR, gendered when the sex is known.
  - **Editing:** tap someone → panel with ＋ Parent / Partner / Child (“with whom?”) / Sibling (shared parents; unknown parents created when needed) and Edit (name, sex, born, order among siblings, deceased + year, note, every link's kind and years, remove a link, delete the person). Changing a parent link's kind keeps the old one in `was` (e.g. *foster since …* → adoptive). Undo on every change. An empty tree offers *＋ Birth mother / Birth father*.
  - **List mode:** grouped by relation to the child, with search.
  - **Import / export:** a .json file, pasted JSON, or the People and Links tables pasted from a spreadsheet (headers included); checks for duplicate ids, links to missing people and cycles; merge or replace. Export downloads JSON.
  - **Storage & sync:** `bld.family.v1` on the device (namespaced on Baby Next); pushed to the Sheet after each change and merged on every load. Viewer keys never see it (the module is off for them and the script never sends it).
- **Apps Script v1.12:** `Family People` and `Family Links` tabs (plain-text cells, so dates like 1986-05 stay text); `family` action merges rows by key (person id; link a|b|type) where the newer *Updated At* wins; deleted rows stay as tombstones so a stale phone can't bring them back; `family` in GET for the family only. Builds on main's v1.11 (one-tap updates removed), merged in.
- Tests: `family_tree` (EN/FR, 49 checks, an invented family): no overlapping cards, centred child, relations, half/step siblings, fade, panel and tap targets, add child under the couple + undo, foster → adoptive history, fold, child pinned across the switch, birth tree colours and start, trees kept apart, list groups and search, import checks (JSON and pasted tables), no section swipe on the canvas, hidden from viewer keys. Apps Script: family merge, tombstones, viewers.

## v2.6.0 — 2026-11-28 · Baby Next · Apps Script v1.10

- **Bottom bar:** the 2.5 pill is gone. The selected tab gets a single light-purple square (`#bbarInd`, the full button size) that glides between tabs with a transform transition. It is re-added after each `renderNav()` at its last spot, so it slides rather than re-appearing. While a section swipe is dragged, `bbarDrag(dx)` moves it toward the tab you'd land on (More stands in for sections not in the bar), and it springs back if you let go early. It respects reduced motion.
- **Insights → Badges card:** "X of Y earned" counts tiers (hidden badges excluded), with 🥉/🥈/🥇/💎/🌟/🔮 counts underneath.
- **Badges page:** a per-level summary at the top: for each tier, the badges that reached it out of the badges that have that tier (`achTierCounts`).

## v2.5.0 — 2026-11-28 · Baby Next · Apps Script v1.10

- **Settings as one page of sections (phones)**, replacing the list → page → ‹ back flow of 2.3: the modal scrolls as one page; each section is a 68 px row (icon, name, what's in it, ▾). Tapping a row opens that section **in place** right under it and scrolls it to the top; its row becomes the section header, tinted, and **sticks to the top while you scroll through the section**, then scrolls away with it when the next sections come. Tapping the header folds it; one section open at a time. Opening Settings on a page (version pill → About & changes, *Setup guide →* links) opens that section. Sideways swiping between pages is off on phones (scrolling replaces it); computers and tablets keep the side menu.
- **Bottom bar:** the selected tab has an accent pill behind its icon (springs in when you switch) and a bold label, not just a colour change.
- Tests: Settings opens folded, every section's tap targets, section opens in place at the top with a sticky header that stays while scrolling, folds on a second tap, opens on a given page; the bottom-bar pill.

## v2.4.3 — 2026-11-28 · Baby Next · Apps Script v1.10

- **Swipe up for the full form.** The one-tap sheets from the Home tiles had no way to set the time, an end time or notes. Now **swipe the sheet up** (anywhere on it, or from the handle; a hint under the handle says so and turns blue when releasing will open it), or tap **⌃ Time, notes & more** at the bottom. The full Quick Log form opens with the start time set to now and what was picked carried over: Diaper → *Wet*, *Poop* or *Wet + Poop* from the pills chosen, with their tags; Meal → the meal type; Milk, Water, Meds, Feed → that category. Replaces the separate *Other amount…*, *Add foods…* and *Log another medication…* links. Swipe down still closes.
- Tests: swipe up carries Poop · hard into the form (with Notes and End time); the button keeps the meal type.

## v2.4.2 — 2026-11-28 · Baby Next · Apps Script v1.10

- **Fix — whole-screen flash when changing day in the Timeline day view.** The card was rebuilt each time (header, filter and ⓘ buttons included). Now the title, date, ‹ › state, the chips and the hours are updated in place; the card, the sticky date bar and the page scroll (the hour in view) are untouched. The jump to the current time happens only when the Timeline is opened. Tests: same card and header after ‹ ›, scroll unchanged.

## v2.4.1 — 2026-11-28 · Baby Next · Apps Script v1.10

- **Fix — Timeline day view jumped to now on every day change.** The scroll to the current time (or the morning on past days) now happens once, when the Timeline is opened from another section. Changing day with ‹ › or a swipe keeps the page at the same hour; the date bar stays fixed and only the chips and hours slide (and follow the finger while swiping). Test: scroll position unchanged after ‹.

## v2.4.0 — 2026-11-28 · Baby Next (redesign, phase 2 complete) · Apps Script v1.10

- **Takeaway-first sections (phones):** in Sleep, Feeding, Health, Routine & Visits, Check-ins and Birth Family, every card folds to its title (with ▾) and one line. Cards that already open with a bold takeaway (the Sleep tab) keep it; for the others the line is worked out from the same data: milk a day this week vs the week before (and the target), the busiest hour for milk, milk and water a day, the late-feed finding, the last bath, foods offered, meals and refusals, new foods, the latest milestone, health notes and follow-ups, the latest weight and percentile, teeth so far, the next vaccines (or earlier ones not logged), wet / dirty a day and the last poop, the routine score this week vs last and the week's best and worst day, check-ins done, contacts this week, the busiest time and the most asked-about topics. Otherwise the card's first short line.
  - Tap the title to open the charts and tables (they redraw at full size); the first card of each section starts open; what you open or close is remembered on this device. The guided tour shows everything unfolded.
- **Day panel (phones):** the routine score lists only the parts that lost points, with **All parts (n at full points)** for the rest; the day's numbers are three across; the header (date, ‹ › ✕) stays at the top while you scroll.
- Tests: `redesign_fold` (six sections × EN/FR, opening a card draws its chart, remembered state, day panel parts). 208 checks.

## v2.3.0 — 2026-11-28 · Baby Next (redesign, phase 4) · Apps Script v1.10

- **Settings (phones):** opens on a list: one 68 px row per page with an icon, its name and a line on what's in it (General: who am I, language, theme, music, translation, private notes…). Tapping opens the page full screen with its name in the title and **‹** back to the list; the phone's / browser's Back does the same before closing. Opening Settings on a page (e.g. the version pill → About & changes) goes straight there. Swiping between pages still works.
- **44 px everywhere in Settings, the setup wizard and the report screen:** buttons (including ✕ / ↺ in tables), fields, selects, colour pickers, range sliders, the routine-score − / +, switches, and inline links (taller hit area, same layout). `tests/smoke.py` audits every Settings page, the wizard and the report controls in English and French.
- **Report screen (phones):** title and Close on one row, then the report type (scrolls sideways), the period or doctor-visit pickers, and saved copies / Save copy / Download. **⚙ Options & comments** (❓ Questions & options for a doctor visit) folds the options and the comments box away; **Print / Save as PDF** is pinned at the bottom.
- **Tablets (721–1024 px):** the Home from 2.0 (hero, primary button, six tiles across, chips, notices) replaces the Today banner, which stays behind the hero's Details. Computers keep the classic Today panel.

## v2.2.0 — 2026-11-28 · Baby Next (redesign, phase 3) · Apps Script v1.10

- **Timeline day view (phones):** the Timeline opens on today as one day, 00:00 at the top to 24:00 at the bottom (46 px an hour), scrolled to now (or the morning on past days). Same segments as the grid (midnight split, lanes for overlaps, wakings drawn striped inside the night, ongoing entries striped); instant entries are icons in a right-hand column (side by side when close), family contact is two dots joined by a line; a red line marks now.
- A sticky bar with **‹ date ›** (tap the date for the day panel) and the day's chips: night, naps (count · total), milk, wet · dirty, routine score (tap for the breakdown). **Swipe sideways** or ‹ › to change day, with a slide; stops at today and the first day logged.
- **Tap a block or icon:** its details in the bottom sheet, with **✏️ Edit** and **📅 Open the day**.
- **Day / All days** at the top switches to the 24-hour grid (rows or columns, display options as before); remembered on this device. Filters: the funnel on the day card, as everywhere. The guided tour gains a *One day at a time* step on phones and shows the grid for its grid steps.
- Tests: `redesign_timeline` (3 families × EN/FR, ‹ and swipe, blocks and markers, details sheet, Open the day, 44 px controls, back to the grid).

## v2.1.1 — 2026-11-28 · Baby Next · **Apps Script v1.10**

- Merged `main` v1.47.0: **🌐 notes in the app's language** (see v1.47.0 below).

## v2.1.0 — 2026-11-28 · Baby Next (redesign, phase 2 part 1) · Apps Script v1.9 (no script change)

- **Touch sizes in every section (phones):** buttons (including the small ones), chips, segmented tabs, fields, switches, the ⓘ and filter buttons, check-in day squares and the day panel's ‹ › ✕ are at least 44 px; text fields 16 px. Segmented tabs that don't fit scroll sideways instead of wrapping. `tests/smoke.py` audits every section (Timeline excepted, phase 3) and the day panel for both demo families.
- **Swipe actions on Today's entries:** swipe left for ✏️ Edit / 🗑 Delete. Delete hides the entry at once (it stays hidden through refreshes) and removes it from the Sheet after the 5-second Undo window, or at once if the app goes to the background. Entries logged on this device and not yet sent can always be taken back.
- **Insights:** a 14-day sparkline on Sleep, Feeding and Routine (the 7 days before in grey, the last 7 in colour).
- **Header (phones):** one row (title, Refresh, Settings, version at 44 px), status pills on a single scrolling line; the score pill and last-sync text are hidden (the score is a Home chip).

## v2.0.0 — 2026-11-28 · **Baby Next** (redesign branch → test site `miketava.github.io/baby-dashboard-next/`) · Apps Script v1.9 (no script change)

Versions **2.x** are the mobile-first redesign (spec: `docs/V7-spec-mobile-first-redesign.md`), built on the `redesign` branch and published to the test site; `main` stays **1.x**. Phases: 2.0 Home and one-tap logging, 2.1 analysis sections and lists, 2.2 phone Timeline, 2.3 Settings / wizard / reports and wide screens. Fixes from `main` merged in bump the patch number.

- **Home (phones):** hero card with the live state and timer and a progress ring toward the next nap window (green → amber → red); *Next* line; tap for the full Today panel (template picker, music, banner lines). One big button for the most likely next log (*Start nap*, *Woke up*, *Bedtime*; at night *Night waking* → *Back asleep*, with *Up for the day* beside it, so one tap never ends the night by mistake).
- **Quick tiles:** Milk (or Feed for newborns), Meal, Diaper, Water, Meds, More…, each with when it was last logged. Mini sheets with big buttons save on one tap: Diaper (*Wet · Poop · Both*, optional how-wet and consistency), Milk and Water amounts, Meal (type preselected; *Ate well · Partly · Refused*), Meds (✓ Given), Feed (start left / right, bottle).
- **Undo / Edit** for 5 s after every quick log. New rows save at once (Undo deletes them); ending a nap, night or outing waits for the 5 s (saved at once if the app goes to the background).
- **Today chips** (day sleep vs budget, milk vs target, wet · dirty, water, routine score) open their section. **Notices** (appointments, meds, vaccines, trends…) as cards: ✕ or swipe sideways hides one for today.
- **Bottom bar:** Today · Timeline · ＋ · Insights · More; long-press ＋ reopens the last thing logged on this device. **Insights:** one card per topic, last 7 days vs the 7 before, with Report and Doctor visit buttons.
- **Feel:** press feedback, spring sheets, number pops, a short vibration on saves (Android), `prefers-reduced-motion` respected. Tap targets ≥ 44 px (checked by a test).
- **Its own storage on the test site** (`bld2.*` keys): first launch copies the connection, settings, Who am I, saved reports and badge state from the current app (never its offline queue or drafts). Own icon (moon with a **2**), name *Baby Next* and offline cache.
## v1.48.0 — 2026-11-28 · **Apps Script v1.11** (update it by hand)

- **One-tap script updates removed.** Besides the Apps Script API in the user's settings, Google requires it to be enabled in each script's own Cloud project, a hidden project Google manages that families usually can't open ("You need additional access to the project"). So *Update script* rarely worked. Gone: the *Update script* button, the Setup guide's one-tap section, the `appsscript.json` manifest (file deleted from the repo) and the `selfUpdate` flag in *Check connection*. When the script is older than the dashboard needs, *Data source* gives the steps to update by hand, then *Check connection* to confirm.
- **Apps Script v1.11:** removes `selfUpdate_`, the `selfUpdate` action, `allowOneTapUpdates` / `stopOneTapUpdates`, so the script can no longer rewrite or redeploy itself. `diagnose` now logs the code version, the web app URL, the connection, viewer keys, the permissions approved and the Daily Log row count, and reminds you to deploy a new version; it no longer calls the Apps Script API.
- **Clean-up (optional) for scripts that had one-tap updates set up:** open `appsscript.json` (⚙ Project Settings → Show manifest) and delete the whole `"oauthScopes"` list, so Google asks for exactly what the script uses (a fixed list would block a permission a future version needs). The `ALLOW_SELF_UPDATE` script property can be deleted; it does nothing now.
- **To update:** *Setup guide → Copy script* → paste over everything in `Code.gs` → Save → *Deploy → Manage deployments → ✏️ → Version: New version → Deploy*.
- Tests: `tests/apps_script.test.js` (19 checks, incl. that the `selfUpdate` action is refused and `diagnose` never calls the API), `tests/smoke.py` (no Update script button or one-tap text).

## v1.47.1 — 2026-11-28 · Apps Script v1.10 (message wording only)

- **One-tap updates and "Apps Script API has not been used in project …":** the script and `diagnose` used to say "switch it on at script.google.com/home/usersettings", which doesn't help when that setting is already on. The API must *also* be enabled in the script's own (hidden, default) Google Cloud project. The messages now say so: open the link in Google's message while signed in as the script's owner and click **Enable**; if Google won't open that project, one-tap updates aren't available for that script and updates are done by hand. The Setup guide's one-tap section is marked *advanced, not available for every script*.

## v1.47.0 — 2026-11-28 · **Apps Script v1.10** (update it for translations)

- **🌐 Notes in the app's language.** Notes are typed in one language; with the app in the other, they show translated, English ⇄ French, by Google Translate through the family's own Apps Script (`LanguageApp`, no key or account needed).
  - **Once per note, shared:** the script keeps each translation in a new **Translations** tab (To · Original · Translation · At) and sends them with the rows, so both phones show the same text and nothing is translated twice. A viewer key gets the translations of the notes it can see and can't ask for new ones.
  - **What's sent:** the dashboard asks for the notes of the last 120 days (newest first, up to 120 per sync, 40 per request), and for a report's whole range when it's opened. Notes that already look like the app's language are skipped. **Private Notes are never sent.**
  - **Where it shows:** Today's entries, the day panel, Milestones and Health lists, Check-in notes, and reports. A small 🌐 marks a translated note (its tooltip / long-press shows the original). The Data table and CSV export keep the originals.
  - **Reports:** Doctor visit and the period / caseworker report use the translations with a footnote ("Notes translated automatically from French…"); the new **Original notes** option puts the originals back. In the Doctor visit summary, questions typed in the other language get **🌐 Translate to …**, which replaces them with the translation to check before printing.
  - *Settings → General → Notes in the app's language* turns it off and shows how many notes are translated, or what's missing (e.g. the script version).
- **Apps Script v1.10:** the `translate` action (family key only) and the Translations tab. **To update:** *Settings → Data source → Update script* with one-tap updates, or *Setup guide → Copy script* → paste over `Code.gs` → *Deploy → Manage deployments → ✏️ → New version*. No new permissions to approve beyond what Google asks for translation, if anything.
- Tests: `tests/apps_script.test.js` (translate once, cached, viewer scope; 21 checks), `tests/smoke.py` (translations: batches, no private notes, French notes skipped, 🌐 in lists, doctor summary in French with footnote, Original notes, translating questions, the setting).

## v1.46.0 — 2026-11-28 · Apps Script v1.9 (no script change)

- **🩺 Doctor visit summary** (spec: `V6 spec — pediatrician visit summary`). *Report → 🩺 Doctor visit* (next to *Reporting period* and *Current filters*): one page, two at most, for a pediatrician, in rounded numbers rather than rows.
  - **Period:** since the last *Medical / Appointment* row (the day after it to today), or the last 14 / 30 / 60 / 90 days; up to 180 days. A second picker names the appointment it's for (accepted calendar appointments, not home visits); opening the type picks the next one within 14 days.
  - **Sections**, each a headline line and a few tiles: **Growth** (latest weight / length / head, WHO percentile then and now, change since the measurement at the last visit; ⚠ when a percentile crosses 2 of the 3rd / 15th / 50th / 85th / 97th lines), **Sleep** (night, naps and 24 h total against the range recommended for her age, bedtime and wake-up median and range, naps per day, night wakings and their usual length, better / same / worse than the previous period, and a small night + nap chart), **Feeding** (milk per day and range, feeds / breastfeeds / bottles for babies, meals eaten well / partly / refused, new foods, allergen groups first tried and in total, reactions, water), **Diapers** (wet per day with the light / medium / heavy mix, dirty per day, longest stretch without a poop, consistency mix, 2+ hard or watery in a row), **Health** (fevers ≥ 38 °C with max and dates, illness and health notes, medications with days and missed scheduled doses, vaccines since the last visit and what was logged after), **Mood & behaviour** (Behaviour tag counts, emotional check-ins vs before), **Milestones & development** (milestones, language and play check-in highlights), **Patterns worth mentioning** (Trends to watch, acknowledged ones marked as such; teething vs sleep; on the placement path, one line on nights after family visits, with no dates or details), and **Questions for the doctor**.
  - **Questions:** the comments box becomes *Questions for the doctor* (saved on this device and in saved copies). *Suggest questions from the log* adds ☐ items from the flags, e.g. "Poop: hard 3 of the last 5 (7 days)", "Night wakings up from 1 to 2.5 per night", fevers, missed doses, a percentile crossing, follow-ups. With nothing typed, ruled lines are left for handwriting.
  - **Presentation:** durations and times to the nearest 5 min, oz to 0.5, ml to 10, per-day figures to one decimal. ▲ ▼ ＝ against the previous equal-length period (green better, red worse; hover for the previous value). Sections with nothing logged are listed on one *Not tracked* line. *Appendix: day-by-day table* is off by default. Print / PDF, Download and saved copies work as for the other reports, in English or French.
  - **Never included:** Private Notes, family-contact details, visit times or the caseworker report's content. The placement path's caseworker report is unchanged.
- **Summary for this appointment:** on an accepted appointment today or tomorrow, a button in its details under *Coming up* and on the *Tomorrow* card.
- **Night wakings: 5 minutes or more.** A waking is an *Awake / Restless* entry of 5 minutes or more (or with no end time); shorter fusses still come off sleep time and still show on the timeline, but no longer count as a waking in "woke within an hour of bedtime" (Sleep → Easiest bedtime), the late-feed / early-wake check (Feeding) or the new per-night waking count. The day panel shows the night's wakings next to *Overnight awake*.
- Tests: `tests/smoke.py` checks the summary for the three demo families in English and French (no Private Notes text, no family-contact or visit details), the waking rule, both buttons, suggested questions, saved copies and the period picker (83 checks).

## v1.45.5 — 2026-11-28 · Apps Script v1.9 (adds a read-only `diagnose` function; no behaviour change)

- **Settings → Data source → 🩺 Troubleshooting → Check connection:** calls your script URL directly and shows what came back: HTTP status, the version it reports, whether one-tap updates are on, whether it's claimed, row count, any error; plus what the dashboard last saw. **Copy result** to share it.
- **Apps Script `diagnose`** (▸ Run in the editor; read-only): the code version in the editor, the connection and one-tap switches, the permissions actually approved (and which one-tap ones are missing), and for **every deployment** its URL, the version number it's pinned to, the script version that version really contains and whether it includes the one-tap manifest. Paste the log to get help.

## v1.45.4 — 2026-11-28 · Apps Script v1.9 (no script change)

- Settings ⓘ buttons: a 40 px tap target with a larger icon, placed at the end of the row they explain: on the label line of a field (e.g. *Who am I*, *Language*), beside the switch or row just above (e.g. *Private notes*), or at the end of a section heading. Tapping still shows / hides the explanation underneath.

## v1.45.3 — 2026-11-28 · Apps Script v1.9 (no script change)

- The **🎵 Play nap / bedtime music** button moved from inside the Today box (where it was hidden when the box was collapsed, and below the status) to the Today header: on phones a full-width button right under the title, above the template picker, shown whether the box is open or collapsed.

## v1.45.2 — 2026-11-28 · Apps Script v1.9 (no script change)

- Sleep music tip: **Later** snoozes it until 4 more naps or bedtimes have been logged (shared between phones); **No thanks** still hides it for good, and **Set it up** opens the setting.

## v1.45.1 — 2026-11-28 · Apps Script v1.9 (no script change)

- **Finding sleep music:** with no playlist set and 3+ naps or bedtimes logged in the last week, the Today box shows a one-time tip during the nap / bedtime window: *Tip: put her lullaby playlist one tap away* with **Set it up** (opens *Settings → General*) or **No thanks** (never shown again, on either phone).
- **What's new can take you there:** a changelog entry can carry a button to the Settings page where its feature is set up. v1.45.0 (*Set up sleep music*) and v1.38.0 (*Turn on private notes*) have one, in the What's new popup and in *About & changes*.

## v1.45.0 — 2026-11-28 · Apps Script v1.9 (no script change)

- **🎵 Sleep music.** *Settings → General → Sleep music*: a playlist link for naps (and bedtime), and optionally a different one for bedtime. Any https link works; Spotify, YouTube Music, YouTube, Apple Music and Deezer links are recognised by name. **▶ Test** opens it. Shared with the other caregiver's phone (Config tab).
  - **On Today:** from 30 minutes before a planned nap or bedtime (today's template, so it follows early wake-ups and visit days) until 30 minutes after, a **🎵 Play nap music** / **🎵 Play bedtime music** button sits at the top of the Today box; it also shows for 30 minutes after a nap or night is started in Quick Log. One tap opens the playlist in the music app.
  - Hidden while she's asleep (past those first 30 minutes), once that nap has been logged, for viewer keys, and whenever no link is set.

## v1.44.2 — 2026-11-28 · Apps Script v1.9 (no script change)

- **Quick Log time buttons everywhere.** The −10 · −5 · −1 · +1 · +5 · +10 row was only shown under *End time* on new entries of "duration" categories (sleep, visits, outings, bath…) and under *Start time* on new entries. It's now under every Start and End time: meals, play, handovers, family contact and the rest, and when editing an existing entry.
- **Settings on phones:** one setting per line at full width (no more two cramped columns cutting off drop-downs like *Day boundary*), 16 px text in boxes, bigger switches whose knob no longer overlaps long labels, and longer explanations inside a setting (e.g. under *Language*) folded behind ⓘ like the others.

## v1.44.1 — 2026-11-28 · Apps Script v1.9 (no script change)

- **Today box header on phones:** row 1 is the title and a labelled **Show ▾ / Hide ▴** button (was a small ▸ / ▾ at the far right); row 2 the template picker across the full width at a readable size; row 3, when the box is collapsed, the current status in full, wrapping instead of being cut off.
- **Today's plan subtitle as chips:** ✨/📌 the template · 🗓️ calendar visit · 🩺/🏠 appointment and time · ⏰ "woke 06:33 · Nap 1 −27m" (or the visit shift) · 🌙 bridge-nap bedtime. The "change it in the banner above" text is now the template chip's tooltip.

## v1.44.0 — 2026-11-28 · Apps Script v1.9 (no script change)

- **Coming up** is now its own card between the Today box and *Today's plan* (it was inside the plan card).
- **Today box header:** the template picker takes the full width, so long names no longer get cut off. The automatic choice shows as **✨ Name** and a template you picked for today as **📌 Name**; the tooltip says which ("Picked automatically for today…" / "Chosen by you for today…"). The 🔔 browser-reminder switch is gone from the header: it's *Settings → Reminders → Enable tab reminders* (same setting, still asks for notification permission).
- **Settings:** *General* is the first tab and where Settings opens. Explanations longer than a line or two are folded behind a small **ⓘ** under their setting (tap to show / hide); short hints stay visible.

## v1.43.1 — 2026-11-28 · Apps Script v1.9 (no script change)

- *Coming up*: the calendar pages sit on a fixed grid (icon · today · then three gap + date columns), so dates line up across the rows instead of each row spacing itself. The empty rounded box under the rows was the tap-for-details panel showing while hidden (a style overrode `hidden`); it now stays out of sight until a date is tapped.

## v1.43.0 — 2026-11-28 · Apps Script v1.9 (no script change)

- **"Coming up" box** at the top of Today's plan, between the template name and the schedule, instead of the calendar strip at the bottom of the schedule.
  - **Closed** (default): 📅 Coming up · 🚗 · 🏠 · 🩺, each with a small count of what's ahead in the next 60 days (blue when one is today or tomorrow; faded at 0), and how soon the next one is ("tomorrow", "in 3 days"). The 🏠 icon appears only when a home visit is coming; 🚗 on the placement path or when visits are on the calendar.
  - **Tap** to open the calendar pages from v1.40 (today → next 3 per kind with the day gaps; tap a page for details). Open / closed is remembered on this device.

## v1.42.1 — 2026-11-27 · Apps Script v1.9 (no script change)

- *Settings → General → Private notes*: when the switch is greyed out, the note now shows the Apps Script version the dashboard actually receives from the web app (e.g. "reports v1.7") and what to do: tap Refresh after redeploying, or, if it still shows the old number, deploy a **new version** of the existing web app deployment (editing `Code.gs` alone doesn't change what the web app runs).

## v1.42.0 — 2026-11-27 · Apps Script v1.9 (no script change)

- **Family contact on the Timeline as linked dots.** A *Family Contact* row with an End Time (a text at 14:00 answered at 18:00) used to be drawn as a 4-hour block, crowding the day's real routine into narrower lanes. It's now drawn in the narrow marker strip (left edge in columns, top edge in rows): a filled 💬 dot when the message came in, a hollow dot when you replied or the call ended, and a thin line joining them. It takes no lane. Tap or hover either dot for the time, the reply time, the wait and the notes. Across midnight, each day shows its part of the line. Contacts without an End Time stay a single dot.

## v1.41.0 — 2026-11-27 · Apps Script v1.9 (no script change)

- **Wakings inside the night block on the Timeline.** An *Awake / Restless* entry that sits entirely inside a sleep entry is drawn **inside** that block (inset, striped) rather than pushed onto a lane of its own, so a night reads as one block from bedtime to morning with its wakings visible. Tap it or hover for the time and length. Restless stretches that start before or end after the sleep (e.g. settling before going up) are drawn as before.
- **Fix: restless time inside a sleep counted as sleep.** With one *Sleep - Night* from bedtime to morning and the wakings logged as *Awake / Restless* rows inside it (how Quick Log logs a night), night sleep, total 24 h sleep, "sleep in the last 24 h" and each entry's asleep time counted the wakings as sleep. They now subtract them. Past nights logged that way may show a little less sleep than before; that's the correction.
- **Data check → Nights logged in pieces.** Nights split into several *Sleep - Night* rows with the restless stretches in the gaps (typically from notes turned into rows) are listed, with **🔗 Merge into one night** each and **Merge all**. Merging extends the first piece to the morning (notes and tags of all pieces kept, the first rating or the first one given), deletes the other sleep pieces from the Sheet (bottom-up), and leaves the restless rows in place. Only nights whose every gap is a logged restless stretch (± 10 min) or under 5 minutes are offered, so unlogged time is never turned into sleep. The ⚠ pill in the header says "n nights in pieces" when there are some.
  - These split nights were also short by 15 minutes per extra piece: each piece got the "typical settling time" taken off as if she'd gone down again. A merged night doesn't.
- Gemini instructions **v8**: one *Sleep - Night* row per night with the wakings as *Awake / Restless* rows inside it, with a wrong / right example.

## v1.40.1 — 2026-11-27 · Apps Script v1.9 (no behaviour change)

- **One-tap update "insufficient authentication scopes".** A web app runs the code *and the manifest* of the version it was deployed with. If the `appsscript.json` manifest was pasted after the running version was deployed, that version doesn't have permission to edit itself yet, even though running `allowOneTapUpdates` in the editor (which uses the latest code) approved it. The dashboard now explains this and opens the Setup guide: do that one update by hand (*Copy script* → paste → *Deploy → Manage deployments → ✏️ → New version*), after which *Update script* works. The guide's one-tap section now says the hand-made deployment is required, and the script's own error message (v1.9) says the same.

## v1.40.0 — 2026-11-27 · **Apps Script v1.9** (update it; includes v1.8)

- **Upcoming visits and appointments as calendar pages.** The three text lines under Today's plan are now one row per kind, 🚗 parent visits, 🏠 home visits, 🩺 appointments: today's date (grey; blue when something is on today), then up to the **next 3**, each a little calendar page (month band + day), with the **gap in days** on the arrow between pages (from the previous one). One line each on a phone. The home-visit row only shows when there is one; the appointment row shows when there are any or when there are no home visits.
  - **Tap a page** for the details below the strip: title, *in 4 days · Tue, Dec 1*, the time and how long, **where** (a link to Google Maps, or the meeting link), the event's description, and its calendar. Tap again to close. Parent visits show the date and times only (their titles are never read).
- **One entry for a wet + poop change.** *Wet + poop* in Quick Log now writes a single **`Diaper - Wet + Poop`** row (it used to write two rows with the same notes). It counts as one wet and one dirty diaper everywhere: per-day counts, targets, the diaper chart, days since last poop, consistency, reports. Older pairs of rows still count as before.
- **How wet:** *Light / Medium / Heavy* pills (stored as the tags `light pee`, `medium pee`, `heavy pee`) on `Diaper - Wet` and `Diaper - Wet + Poop`, next to the poop consistency on combined changes. *Health → Care tracking* shows the mix for the range. Picking one replaces the previous choice (same for consistency, which used to add up in the Tags box).
- **Apps Script v1.9:** appointments and home visits also carry the event's location and description (trimmed), for the tap-for-details view. Family key only; viewer keys get no calendar data at all. Includes v1.8 (private notes for viewers). **To update:** *Copy script* → paste over `Code.gs` → *Manage deployments → ✏️ → New version*, or *Update script* with one-tap updates.
- Gemini instructions **v7** (`docs/daily-log-schema.md`): `Diaper - Wet + Poop` as one row, the pee tags, and never writing to *Private Notes*.

## v1.39.1 — 2026-11-27 · **Apps Script v1.8** (update it)

- **Fix:** v1.38 shipped Apps Script v1.8 but the dashboard still asked for v1.7, so *Data source* said the script was up to date, no 🔧 notice or *Update script* button appeared, and the *Private notes* switch stayed greyed out with no way forward. It now asks for v1.8. The build refuses to run if the two numbers ever disagree again.
- The greyed-out *Private notes* note links to *Data source → Apps Script*.

## v1.39.0 — 2026-11-27 · Apps Script v1.8 (no script change)

- **Phones: full-screen Quick Log with thumb-sized controls.**
  - Quick Log fills the screen (no gap at the top); the title bar has a 44 px ✕.
  - Pills and chips (tags, meal, amounts, soothing, play…) 42 px tall instead of 23; the −10 … +10 time row spreads across the width as six equal buttons; **Now** buttons 48 px.
  - Text boxes, times, dates and drop-downs 48 px tall with **16 px text**, which also stops iPhone Safari zooming in when you tap a field. Notes boxes are taller.
  - **← Back / Save** are pinned to the bottom of the screen (Save takes the rest of the width), so saving never needs a scroll.
  - Main-screen buttons slightly taller with bigger icons; same three-across groups.
  - Swipe down from the top bar or ✕ still closes it (anything typed is kept as a draft, v1.37.2). Computers and tablets are unchanged.

## v1.38.0 — 2026-11-27 · **Apps Script v1.8** (needed for private notes)

- **🔒 Private notes** (*Settings → General → Private notes*, off by default, shared between your devices). Quick Log gets a second, dashed notes box: **Private notes · only for the family, never in reports or shared**.
  - Saved in their own **Private Notes** column (added to the Sheet the first time one is saved). Shown with a 🔒, in grey italics, under the entry in Today's entries and the day panel.
  - **Never reshared:** not in reports (printed, PDF or saved copies), the CSV export, *Copy for AI*, or anything a viewer key receives. The Apps Script removes every column whose name starts with *Private* / *Privé* before sending rows to a viewer key, so a caseworker's dashboard never gets them.
  - Merging an entry logged twice keeps both private notes too (with who wrote each).
  - Anyone with edit access to the Google Sheet itself can still see the column.
- **Apps Script v1.8:** the private-column filter for viewer keys. Until a connected script is v1.8, the switch is greyed out with a note, so private notes can't be written where a viewer might get them. **To update:** *Settings → Setup guide → Copy script* → paste over everything in `Code.gs` → *Deploy → Manage deployments → ✏️ → New version* (or *Update script* in *Data source* if one-tap updates are on).

## v1.37.2 — 2026-11-27 · Apps Script v1.7 (no script change)

- **Quick Log keeps unsaved typing.** Closing a form with something typed and not saved (phone Back, ✕, swipe down, or ← Back to the list) keeps it as a draft, with a short "Not saved: reopen Quick Log to restore it" note. Reopening Quick Log shows it at the top (category, time and the start of the notes) with **↩ Restore** (back in the form, exactly as left, including edits of an existing entry) or **Discard**. Saving clears it. Kept on this device for 6 hours; a form you only opened and closed leaves nothing behind.
- **Quick Log:** the *−10 · −5 · −1 · +1 · +5 · +10* row under each time no longer has its own *now* chip, which did the same as the **Now** button right beside the field.

## v1.37.1 — 2026-11-27 · Apps Script v1.7 (no script change)

- **Phones: toasts out of the way.** Short messages ("Saved to Google Sheet ✓", "Merged into one entry ✓"…) now sit above the bottom bar instead of over the ＋ Log button, and they no longer catch taps: a tap on one goes to whatever is underneath. Their text can't be selected either, so a quick tap no longer starts Chrome's tap-to-search / Google Lens on "Google Sheet".

## v1.37.0 — 2026-11-27 · Apps Script v1.7 (no script change)

- **Early wake-ups move the morning.** When the night ends 20+ minutes before the template's *Wake* time, the morning's meals and routine steps and **Nap 1** move earlier by the same amount, capped at **30 minutes** (*Settings → Targets → Wake windows → Early wake-up: move Nap 1 by up to*; 0 keeps template times).
  - Capped rather than following the wake window all the way: holding close to the schedule avoids reinforcing early wakings. **Nap 2, the cutoff and bedtime stay put**, so the day eases back to the template.
  - Today's plan shows the moved times and says why ("woke at 06:15: morning and Nap 1 moved 30m earlier"), as do the day panel and the timeline overlay. The routine score judges Nap 1 against the moved time, so a sensible earlier nap isn't marked late or early.
  - Uses the logged end of the night (the *End night* in Quick Log). Not on visit or appointment days, where the visit sets the naps.
  - The Today banner's wake-window hint ("Nap 1 window opens at …") is unchanged and still counts the full wake window from the real wake-up.
## v1.36.0 — 2026-11-26 · Apps Script v1.7 (no script change)

- **🦣 Fiddle Faddler** (a nod to the Mammoth Club): counts refreshes forced on this phone, from the header's ↻ button or a page reload (pulling down in Chrome, F5 on a computer; detected with the Navigation Timing `reload` type). Auto-refresh timers, the sync on opening and syncs after saving don't count. Tiers 5 / 25 / 100 / 250 / 500. Starts at 0 (nothing to count backwards) and is **device-only**: kept in this browser (`bld.fiddle.v1`), never written to the Config tab, so each phone has its own.

## v1.35.1 — 2026-11-26 · Apps Script v1.7 (no script change)

- **Badges in ounces:** Milk Run and Hydration Station tiers are round numbers for imperial units: 350 / 1,700 / 8,500 / 34,000 oz for milk and 35 / 350 / 1,700 oz for water (nearest 50 under 1,000, 100 under 10,000, then 1,000). Metric stays 10 / 50 / 250 / 1,000 L.
- Fix: the summary toast at the end of the badge catch-up had a see-through background (its gradient used the semi-transparent accent colour on its own).

## v1.35.0 — 2026-11-26 · Apps Script v1.7 (no script change)

- **🏆 Badges** (*More → Badges*, new *Badges & achievements* feature, on by default). 22 tiered badges computed from the log: Scribe, Tag Team, On the Dot, Daily Habit, Night Owl, Changing of the Guard, Code Brown, Double Duty (another diaper within 60 min; wet + poop at the same moment is one change), Sandman, Long Haul, Nap Collector, Road Trip, Milk Run, Hydration Station, Left Right Repeat, Adventurous Eater (different foods ever), Rainbow Plate (most different foods in one Monday–Sunday week), Allergen Ace (allergen groups offered: 3 / 6 / 9), Tooth Fairy, Firsts, Out and About, Tummy Time Titan. Spec: `V5 spec — achievements & badges`.
- **Grid:** a ring to the next tier around each icon, `x / y`, and tier pips (Bronze → Silver → Gold → Platinum → Legendary → Mythic). Tap for every tier with its date and a progress chart. **Press and hold** (right-click on a computer) to hide a badge; hidden ones fold under *Hidden (n)*. Two charts show when tiers were earned and the running total; with two caregivers signing entries, a third shows who logged what.
- **Retroactive and dated by the log.** A tier's date is when the event that crossed the threshold happened (*Logged At* for On the Dot and Night Owl), not when the badge appeared. First earned dates are saved in the Config tab (`badges`), so deleting old rows never takes a badge away. Demo data and viewer keys never save anything.
- **Celebrations, per phone.** The first time a phone sees a child's badges they come as a string of toasts, oldest first, one per badge at its highest tier, ~1.2 s apart, with *Skip all* and a summary at the end. After that a new tier gets confetti, a short Web Audio sound (no files) and a pop-up where the ring fills and the next tier's pip lights up. They wait while Quick Log or a dialog is open. No sound 19:00–07:00 or while the child is logged as asleep; 🔊 toggles sound on this phone; *Replay* shows them again. `prefers-reduced-motion` skips confetti and animation.
- **Follows your setup:** no breastfeeding badge on the adoption path, Tummy Time only under 9 months (or once some is logged), diaper / food / water / teeth / milestone badges only with those features on. Household badges (Scribe, Tag Team, On the Dot, Daily Habit, Night Owl) count every child.
- Tests: `tests/badges.py` (30 checks). `tests/smoke.py` can now be imported.

## v1.34.0 — 2026-11-26 · Apps Script v1.7 (no script change)

- **Vaccine schedule: Québec or Ontario.** *Settings → Reminders → Vaccine schedule* has Québec (PIQ), **Ontario** (routine publicly funded schedule: 2, 4, 6, 12 and 18 months, then 4–6 years) or Off. The setup wizard asks on the Units step ("Elsewhere / don't track vaccines" turns it off). The Health card, the banner reminders, the booking hint and the tour name the schedule in use. Existing setups stay on Québec.
- **"Do this on a computer"** in the Setup guide (steps 1–4) and the wizard's *Connect a Google Sheet* option: the Apps Script editor is close to unusable on a phone. Estimate now ~10 minutes.
- **iPhone connecting.** A Home Screen app on iPhone doesn't share storage with Safari, so tapping a *Connect another phone* link only connected Safari. *Settings → Data source* now has **Got a connect link?**: paste the link there (shown open on a phone that isn't connected yet). The guide's phone step explains Android vs iPhone.

## v1.33.0 — 2026-11-26 · Apps Script v1.7 (no script change)

- **No entry with something new in it is hidden.** The duplicate check used to keep the "richer" of two near-identical rows (same category, starts within 10 minutes) and count the other once, so a second caregiver's detailed note could disappear from the dashboard (it stayed in the Sheet). Now:
  - A copy is hidden only if it **adds nothing**: its notes are empty or already in the other's, its tags are a subset, and its rating, amounts, value and end time add nothing.
  - Otherwise both are kept and shown, flagged as **logged twice**. Two instant entries with different notes (e.g. two dinners, no end time) are flagged too; they used to be ignored. Two different medications at the same time are not.
- **Merge them:** a 🔀 note in the Today banner (entries from today and yesterday) → **Compare & merge**, also in the ⚠ data check under *Logged twice*. **Merge into one** updates the first entry: both notes, each prefixed with who wrote it when the *Logged By* names differ, tags combined, an empty rating / end time / amounts / value / asleep time filled from the other (a different rating is added to the notes), *Logged By* listing both; then the second row is deleted. **Keep both** stops flagging that pair (shared with the other caregiver).
- **An edit that can't be saved** (the row changed in the Sheet meanwhile) now reopens what you typed in Quick Log as a new entry, ready to save and merge, instead of being dropped.
- Fix: a *Logged By* column is never mistaken for *Logged At* in a Sheet that doesn't have *Logged At* yet.

## v1.32.0 — 2026-11-26 · Apps Script v1.7 (no script change)

- **Template Sheet.** *Settings → Setup guide* starts with **📄 Copy the template Sheet**, Google's "Make a copy" page for a blank Sheet with the *Daily Log* tab and headers ready. The copy lands in the person's own Drive, private to them. Step 2 then pastes the latest script over whatever `Code.gs` holds.
- The setup wizard's *Connect a Google Sheet* option mentions the template (and still opens the guide on Finish).

## v1.31.0 — 2026-11-26 · Apps Script v1.7 (no script change)

- **Acknowledge a trend.** *Trends to watch* (Today banner and Routine tab) gets **✓ Got it** for a trend you've seen and expect, e.g. less day sleep because of a new routine.
  - It leaves the Today banner (the next unacknowledged trend shows instead, if any) and folds under *Acknowledged* on the Routine tab, with when and by whom, and **Undo**.
  - It stays hidden for 14 days: by then the two-week comparison has caught up with the new normal, so an expected change stops being flagged on its own.
  - It comes back sooner if it gets clearly worse than when it was acknowledged (15% or the trend's own threshold, e.g. 30 more minutes less day sleep).
  - Kept in the Sheet's Config tab, so acknowledging on one phone clears it on the other. Per child.

## v1.30.1 — 2026-11-26 · Apps Script v1.7 (no script change)

- **Today's plan keeps the last 45 minutes in view.** Items that ended (or, without an end, started) up to 45 minutes ago stay in the list, slightly dimmed, instead of folding under *Earlier today*. One that isn't logged yet shows "due 20m ago" instead of "not logged", so running a few minutes behind on a nap or meal doesn't hide it. Older items still fold away.

## v1.30.0 — 2026-11-26 · **Apps Script v1.7** (update it)

- **No secret in the script any more.** The secret and the viewer keys live in the script's *Script properties* (⚙ Project Settings), not in its code, so setting up is: paste the script, deploy, paste its URL into *Settings → Data source*.
  - The first dashboard to connect to a new script **claims** it: it sends a secret (its existing one if it has one, or a new random one) and the viewer keys. A script that's already claimed refuses another claim.
  - Upgrading from v1.6: paste v1.7 over everything and deploy a new version. On the next sync the dashboard sees an unclaimed script and stores the secret it already uses, so other phones keep working. (A secret shorter than 16 characters is replaced by a new one; reconnect the other phones with the link below.)
  - `resetConnection` (▸ Run in the editor) disconnects everything so a dashboard can claim the script again.
- **Connect another phone** (*Settings → Data source*): a link holding the script URL and the secret. Opening it connects that phone and removes the secret from the address bar. Send it privately.
- **Viewer keys** take effect as soon as they're created in *Settings → Sharing*, and stop as soon as they're removed. No lines to paste, no redeploy.
- **One-tap script updates (optional).** Turned on only from the Apps Script editor (▸ Run `allowOneTapUpdates`), plus the Apps Script API switched on and the `appsscript.json` manifest from the Setup guide. Then *Update script* in *Settings → Data source* replaces `Code.gs` (and `Reminders`, keeping its settings block) with the versions this dashboard carries and redeploys the same URL. Each update sends a note to your ntfy topic, if reminders are set up. `stopOneTapUpdates` turns it off.
- New file: `apps-script/appsscript.json` (the manifest, with the permissions one-tap updates need). Only needed for one-tap updates.
- **To update:** Settings → Setup guide → *Copy script* → paste over everything in `Code.gs` → *Manage deployments → ✏️ → New version*. Reminders don't need re-pasting.

## v1.29.1 — 2026-11-26 · Apps Script v1.6 (no script change)

- **Upcoming visits by type** in Today's plan: 🚗 **Parent visits** (away, from the calendar), 🏠 **Home visits** and 🩺 **Appointments** (the ones marked for the child), each on its own line, up to three each.
- **Tomorrow card** (shown from 15:00 the day before): now also before a home visit or an appointment, titled "Tomorrow: home visit 14:00–15:00" / "Tomorrow: appointment", with the event's title and that day's plan. Before a parent visit it still adds how the nights after past visits went.

## v1.29.0 — 2026-11-26 · **Apps Script v1.6** · **Reminders v2.1** (update both)

- **Visits at home** (e.g. the social worker coming over) are no longer counted as time away with car naps.
  - Calendar events titled **"Home visit …"**, **"… à domicile"** or **"… à la maison"** come through like appointments: the Today banner asks once whether they're for the child (🏠), and Settings → Schedule templates lists them as *at home*.
  - Accepted ones use a **Home Visit Day**: the Baseline Home Day as it is, plus the visit at its real time. No car naps, nothing moved. Built from the current Baseline each time, so it never goes stale. If the visit overlaps a nap, its block says so ("overlaps Nap 2 (14:45–16:00): nap before or after the visit").
  - Off-site visits with the family keep titles like "Visite parents et …" and the visit days as before.
- **Calendar titles:** what an event is depends on the part **before a dash**: "Home visit - Marie (TS)", "Visite parents et Ava - Julie" or "Home visit - Dr Martin" can carry who's coming or a note without changing the plan. If that part says nothing ("Ava - pédiatre"), the whole title is used. Full titles are shown only to you, never in reports or to viewer keys.
- Lock-screen reminders (Reminders v2.1) follow home visits the same way ("Home visit at 14:00"), with naps unchanged.
- **To update:** Settings → Setup guide → *Copy script* → paste over `Code.gs` → *Manage deployments → ✏️ → New version*. If you use ntfy reminders: Settings → Reminders → *Copy add-on* → paste over the `Reminders` file and save (no need to run anything).

## v1.28.1 — 2026-11-26 · Apps Script v1.5 (no script change)

- **Swipe between Settings pages** (phones): left for the next tab, right for the previous one (Child & features → Data source → … → About & changes). The page slides out and in, and the tab row scrolls the new page's tab into view and flashes it; the first and last pages spring back. Sideways-scrolling code blocks keep their swipe until their edge, and form fields never trigger it. Uses the same switch as the section swipe (*Settings → General → Display*).

## v1.28.0 — 2026-11-26 · Apps Script v1.5 · **Reminders v2** (re-paste the Reminders file)

- **Lock-screen reminders (ntfy) rebuilt.** The add-on now reads your templates and medications from the Sheet's Config and Medications tabs, so editing them in the dashboard changes the reminders with no re-pasting. It follows the same day as the dashboard:
  - Visit days from a logged visit or your calendar (early, late morning, midday, afternoon), and accepted calendar appointments (morning, midday, afternoon), lined up with the real time.
  - Your "today's template" override, weekday-only steps and bedtime routines on their nights (bath night follows bedtime).
  - **Medications:** a high-priority reminder at each dose time, and a second one after an hour if the dose isn't logged (Meds row naming it). Nothing once it's given.
  - **Quiet while she's asleep:** no nap or bedtime reminder while a sleep is in progress, or once she already went down early.
  - Tapping a reminder opens the dashboard. Each child's name prefixes the title when there are several.
  - ▸ Run `previewReminders` in Apps Script to see today's list; `installReminderTrigger` now sends a test message.
- **Settings → Reminders → Copy add-on** fills in your topic, warning time and which reminders are on. Paste it as a second script file named `Reminders` (replacing the old one), then ▸ Run `installReminderTrigger` once. Needs `Code.gs` v1.5.
- Tests: `tests/reminders.test.js` (8 checks).

## v1.27.1 — 2026-11-26 · Apps Script v1.5 (layout only, no behaviour change)

- **Easier script updates.** In `Code.gs`, `SECRET` and `VIEWERS` are now at the very top, above a line marking where updates start: keep those, replace the rest.
- Even simpler: **Copy script** (*Settings → Setup guide*) now fills in your secret (your connection token) and the viewer keys created in *Settings → Sharing*. In Apps Script: select all, paste, *Deploy → Manage deployments → ✏️ → New version*. The toast says what was included; viewer lines added to the script by hand aren't.
- Viewer keys are now shared between your devices through the Sheet (Config tab), so the copied script has them whichever device you copy from.
- Secrets and labels with apostrophes or backslashes are quoted correctly in the copied script and the viewer lines.

## v1.27.0 — 2026-11-26 · **Apps Script v1.5** (update needed to save soothing tags and the asleep time when ending a nap)

- **Going up vs. asleep.** A nap's or bedtime's Start Time stays the start of the routine (diaper, milk, rocking), so schedule targets and the routine score are unchanged: going up at 9:57 still counts as an on-time nap.
  - Sleep amounts (day sleep, night sleep, 24 h) and wake windows now use when she was **actually asleep**:
    1. the new optional **Asleep At** time (Quick Log: a field with *+5 / +10 / +15 / +20 / +30 min after going up*, also when ending a nap), else
    2. the end of an **Awake / Restless** entry overlapping the start (how long settlings are logged), else
    3. a **typical settling time**, 15 min by default, set separately for naps and bedtime in *Settings → Targets → Falling asleep*. Car naps start asleep.
  - Entries show e.g. "1h 8m asleep · 10:12 (15m to settle)", with "~" when the time is assumed. Bedtime effort ("Easiest bedtime") uses the real asleep time when it's known.
  - The Sheet gets an `Asleep At` column the first time one is saved.
- **What helped to sleep:** pills on naps, bedtimes and Awake / Restless entries, also when ending a nap: on own, rocking, holding, walking, lullaby, humming, shushing, white noise, story, patting, back rub, pacifier, milk, lovey, stroller, contact. Stored as tags.
  - **Sleep tab → What Helps Her Settle:** for each method, the typical time to fall asleep (only from known asleep times) and how long restless stretches lasted, green / orange when a few minutes quicker / slower than usual.
- **Time buttons** in Quick Log are now **now · −10 · −5 · −1 · +1 · +5 · +10** min. Each nudges whatever time is in the field, so taps add up (crossing midnight moves the date).
- "Pretend" play reads **Pretend / imaginary** (same tag).
- An "asleep at" time outside going-up → end is refused with a message.
- **Apps Script v1.5:** ending a nap can also add tags (merged with the row's) and the asleep time. Paste the new `Code.gs`, keep your `SECRET` and `VIEWERS`, then *Deploy → Manage deployments → ✏️ → New version*. (If you haven't deployed v1.4 yet, this one includes it.)
- Gemini instructions v6: `Asleep At` column, Start Time = going up for sleep, soothing tags, `puzzle`.

## v1.26.0 — 2026-11-26 · **Apps Script v1.4** (update needed for calendar appointments)

- **Template library** (*Settings → Schedule templates*, at the top): ready-made days that fit the family and the child's current nap count (built for 1 or 2 naps, from the Baseline Home Day).
  - *Placement path:* **Midday Visit** (12:00–13:30) and **Afternoon Visit** days join the early and late-morning ones. Visits now pick among the four by start time: up to 09:30 early, up to 11:30 late morning, up to 13:15 midday, then afternoon. Times still slide to the real visit.
  - *Everyone with a schedule:* **Morning**, **Midday** and **Afternoon Appointment** days, and a **1-nap transition day** offered from 12 to 24 months while the baseline still has two naps.
  - The days the automatic choice needs are added once by themselves (a deleted one isn't re-added); *Add* / *Replace* for the rest. Birth and routine families no longer start with the visit templates; newborns get none.
- **Appointments from your calendar** (Apps Script v1.4): timed events whose title looks like an appointment (médecin, pédiatre, dentiste, CLSC, clinique, vaccin, rendez-vous, rdv, physio, optométriste…) from the calendars the script reads.
  - The first time one appears, the **Today banner** asks *for Ava?* with ✓ Yes, plan around it · ✕ No · **Ignore this calendar** (e.g. a parent's work calendar). Answers are kept in the Sheet's Config tab, so they're asked once for the whole family.
  - An accepted one between 08:00 and 16:30 picks the morning (before 11:00), midday (to 13:15) or afternoon appointment day, with the naps around it moved to the real time. Today's plan names it (🩺) and lists upcoming ones.
  - *Settings → Schedule templates → Appointments from your calendar*: the last 2 weeks and next 60 days, each marked for the child or not, and the ignored calendars (✕ to stop ignoring).
  - Privacy: for these events only, the script sends the title and calendar name to the family's key (needed for the question), never to viewer keys. `APPOINTMENTS = false` turns it off. Visits still send only dates and times.
- "Visite médicale" and similar titles now count as appointments, not as family visits.
- **To update the script:** paste the new `Code.gs` (keep your `SECRET` and `VIEWERS`), then *Deploy → Manage deployments → ✏️ → New version*. No new permissions.

## v1.25.4 — 2026-11-26 · Apps Script v1.3 (no script change)

- **Puzzle** added to the play activities (Quick Log → Play, and the Play area of the daily check-in). Stored as the tag `puzzle`.

### Repository · 2026-11-26

- The source is now in the repo: `src/` (70 files by concern, joined by `node tools/build.js` in the order of `src/BUILD_ORDER`), with `apps-script/Code.gs` as the single copy of the script, inlined at build time. The built `index.html` was checked byte-for-byte against the previous build.
- Tests: `tests/apps_script.test.js` (the script against an in-memory Sheet) and `tests/smoke.py` (30 browser checks).
- Removed five unused functions left behind by earlier changes (no visible change).

## v1.25.3 — 2026-11-26 · Apps Script v1.3 (no script change)

- **Filter button only where filters apply.** An audit changed each filter (range, day type, search, categories) and checked which sections changed. The funnel is removed from the seven that never do, because they always use their own window: Growth (every measurement, for the WHO curves), Teeth, Medications (last 30 days), Vaccines (the Québec schedule), Allergen upkeep, Trends to watch (last days vs the two weeks before) and Cocooning (the settling-in period). Every other section keeps it.

## v1.25.2 — 2026-11-25 · Apps Script v1.3 (no script change)

- **Guided tour updated** (37 steps, phone and computer, English and French):
  - *Quick Log:* groups, the 🍼 Milk amounts and 🍽 Meal picker, forms showing only the fields that fit, the first-name prompt, and swipe down to close.
  - *Sections:* swipe left / right on the page to move between sections (and where to turn it off).
  - *New step, Display options:* what the timeline's display button changes vs. the filter, including compact / all labels and the colour key.
  - *Badges:* explains the compact stacked badge.
  - *Calendar & routine score:* ‹ › or a swipe moves between days in the day panel.
  - *New step, Medications* (when one is set up).
  - *Make it yours:* score sliders (100 points) and settings kept in the Sheet's Config and Medications tabs.

## v1.25.1 — 2026-11-25 · Apps Script v1.3 (no script change)

- **Compact day labels on the Timeline** (default on phones): a day's milestones, notes, measurements and check-ins are stacked into one badge of icons (with a count when there are several of a kind), e.g. "⚖️ 📏 ⭐ 💗"; hover or long-press for the text, tap the day for the full list. **All labels** shows each one as before (default on computers). Switch in the timeline's display options.
- **Phones: clearer Display options.** The timeline's *⚙︎ Display* button is now a round sliders icon beside the filter and ⓘ. It opens a boxed **Display** panel (rows / columns, order, target overlay, diapers & meds, labels) with a separate, labelled **Colour key** under it, so it no longer looks like the filter's category list. The filter (funnel) still chooses *which* days and categories are shown; Display only changes *how* they're drawn.

## v1.25.0 — 2026-11-25 · Apps Script v1.3 (no script change)

- **Swipe between sections** (phones): swipe left / right on the page to go to the next / previous section in menu order: Today → Timeline → Check-ins → Routine → Sleep → Feeding → Health → Birth Family → Data (sections you've turned off are skipped).
  - The page follows your finger and slides out, and the new section slides in. A dark label at the top shows where you're going while you drag ("Sleep ›"), then names the section with a row of dots for its position. The bottom bar highlights it as well.
  - Stops at Today and at Data (the page springs back and the label shows where you are).
  - Sideways-scrolling things keep their swipe until they reach their edge: on the Timeline grid, swiping left scrolls the grid first; once it's at the end, the next swipe moves on. Form fields never trigger it, and swipes starting at the very edge of the screen are left to the phone's own back gesture.
  - On by default; turn it off in *Settings → General → Display*. Kept on each device.

## v1.24.4 — 2026-11-25 · Apps Script v1.3 (no script change)

- **Swipe between days in the day panel** (the score breakdown and day details), on phones: swipe left for the next day, right for the previous one. The page follows your finger, slides out, and the new day slides in from the other side, so the change is obvious. It stops at today and at the first day logged, with a small bounce and a short note.
- The **‹ ›** buttons and the ← → keys now always go to the previous / next calendar day (they used to follow the Timeline's sort order), with the same slide, and grey out at either end.

## v1.24.3 — 2026-11-25 · Apps Script v1.3 (no script change)

- **Swipe down to close** (phones): drag Quick Log or the More panel down and let go to close it, like ✕; a quick flick works too. From the handle or title bar it always works; inside the list, only when the list is scrolled to the top (otherwise the drag scrolls the list). A short drag springs back. Taps on buttons are unaffected.

## v1.24.2 — 2026-11-25 · Apps Script v1.3 (no script change)

- **One 🍽 Meal button** in Quick Log instead of a button named for the time of day plus a separate Snack. The form opens with **Breakfast / Lunch / Snack / Dinner** at the top, the one for the time of day already picked; the Sheet still gets that category.
- **Logging earlier meals later:** picking Breakfast or Lunch in the evening sets the start time to that meal's planned time today (from today's template). Picking the meal for the current time brings back "now". A start time you changed by hand is never touched.
- Fix: a quick-amount button (milk, water, meal) only greys out the other buttons in its own row.

## v1.24.1 — 2026-11-25 · Apps Script v1.3 (no script change)

- **Quick Log shows only the fields that fit:** Milk for milk and bottles, Water for water and meals, Outcome / Rating only where there are ratings (meals, sleep, handovers, health, mood, family contact). Pump, meds, weight, length and temperature keep their own value field. Tags (with the category's suggested chips) and Notes are always there. A field that already has a value always shows, so editing never hides data. Custom entries keep everything.
- **Phones:** one field per line in Quick Log; Date, Start time and End time each get their own line, with the now / −5 / −15 / −30 min / −1 h buttons right under them.

## v1.24.0 — 2026-11-25 · Apps Script v1.3 (no script change)

- **Quick Log groups:** the buttons sit under small headings with a divider: Sleep, Feeding, Diapers, Health & growth, Activities, Visits & family, Other. Anything in progress (End night, End nap, breastfeeding switch / end) stays first in its group, highlighted. *Suggested now* is unchanged at the top.
- **Drop-off and Pick-up icons:** 👋 Drop-off (saying goodbye), 🤗 Pick-up (welcome back), instead of the same 🤝 on both. The Handover category keeps 🤝 elsewhere.

## v1.23.6 — 2026-11-25 · Apps Script v1.3 (no script change)

- **Phones:** dragging inside Quick Log (including in the gaps between buttons), a dialog, the day panel or the filter panel no longer scrolls the page behind it.
- **One 🍼 Milk button** in Quick Log instead of four (+2 / +3 / +4 / +5 oz). The amounts are quick chips under the Milk field: 2 / 3 / 4 / 5 oz, or 60 / 90 / 120 / 150 ml in metric. Bottle entries get the same chips.

## v1.23.5 — 2026-11-25 · Apps Script v1.3 (no script change)

- *Who am I* is just a first name: the role picker is removed from Quick Log and *Settings → General* (the role was never written to entries; *Logged By* has always been the name only).

## v1.23.4 — 2026-11-25 · Apps Script v1.3 (no script change)

- On the adoption / placement path, the *Who am I* roles read **Foster dad**, **Foster mom** and **Foster parent** (Papa / Maman / Parent d'accueil), so they can't be mixed up with the birth parents ("mom" / "dad" in Family Contact). Other paths keep Father / Mother / Parent. Only the name goes into the Sheet's *Logged By* column.

## v1.23.3 — 2026-11-25 · Apps Script v1.3 (no script change)

- The ⓘ and filter buttons stay pinned in the top-right corner of each section when the ⓘ text is open, instead of dropping below it.

## v1.23.2 — 2026-11-25 · Apps Script v1.3 (no script change)

- **Who am I in Quick Log:** until a name is set on a device, Quick Log opens with "Who's logging on this device?" (first name and role). *Not now* hides it for the session. Once set, the bottom of Quick Log shows "Logging as Mike · Father" with a *change* link. It's still in *Settings → General → On this device* too.

## v1.23.1 — 2026-11-25 · Apps Script v1.3 (no script change)

- **Routine score weights as a 100-point pool** (*Settings → Routine score*): each part has a slider with − / +, and a counter shows the points left. Once all 100 are used, a part can only go up after another goes down. While points are unspent, a warning says how many (scores still work in the meantime, scaled to what's assigned). **Default split** and **Clear all** buttons.
- The "how each part is scored" notes now describe the graded nap timing (full within 20 min, none at 75 min) and cutoff (full up to 10 min past, none at 60 min).

## v1.23.0 — 2026-11-25 · Apps Script v1.3 (update needed)

- **Shared settings in the Sheet.** Child profiles, targets, day templates, scoring, family-contact rules, check-in time and medications now live in two tabs, **Config** and **Medications**, so every caregiver's device stays in step without re-exporting the config.
  - Nothing to prepare: the script creates both tabs. The first device that syncs after the update copies its current settings into them.
  - **Medications** is one readable row per medication and can be edited right in the Sheet; the dashboards pick up the change on their next sync.
  - Changes made on a device are pushed about a second later; changes made elsewhere are applied on the next sync, with a short notice.
  - Kept per device: language, theme, filters, reminders, connection and *Who am I*. View-only keys never receive these tabs.
  - *Settings → Data source* shows the status and a **Push this device's settings to the Sheet** button (to make one device's settings the reference).
- **Apps Script v1.3:** returns the Config and Medications tabs to the family's key and accepts `config` and `meds` writes. Paste the new `Code.gs`, keep your `SECRET`, then *Deploy → Manage deployments → ✏️ → New version*. No new permissions.

## v1.22.1 — 2026-11-25 · Apps Script v1.2 (no script change)

- Upcoming items lead with how far away they are: *Next visits* in Today's plan ("in 6 days (Dec 1 11:00–12:30)"), "Coming up" appointments in the banner ("tomorrow (Thu, Nov 26 09:30)") and the vaccine reminder.

## v1.22.0 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Sleep tab redone** (same data, easier to read; each card opens with a one-line takeaway in bold):
  - **Sleep per day:** night sleep and naps stacked per day, with a 7-day average line. Only days whose night is logged are shown.
  - **Wake windows:** one row per window. The bar is her usual range (middle half of days), the dark line the typical value, and the green shading your target ± 15 min.
  - **Naps and the night after** (replaces the scatter plot): average time awake at night after days with less / normal / more day sleep, or after an early / on-time / late last nap.
  - **Easiest bedtime** (replaces the scatter plot): minutes to fall asleep by final wake window (around your target), and how often she woke within an hour.
  - **Outings & travel:** cells noticeably worse than a quiet home day are orange, better ones green.
- **Logged by:** *Settings → General → On this device → Who am I* (first name and role). It stays on each device and isn't exported with the config. Entries added from that device get a `Logged By` column in the Sheet (added automatically), and the name shows small under each entry's time. It's also included in Copy for AI.

## v1.21.5 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Sleep vs plan on each entry:** naps say which planned nap they matched and how far off they were ("Nap 1: down 17m late · woke 23m early"); night sleep says "to bed 25m late" or "bedtime on target". Shown in Today's entries and the day panel; anything over 20 minutes is in orange. Today's plan adds the same as start / end minutes, e.g. "✓ 10:32–11:07 (+17m / −23m)". Within 5 minutes counts as on time.

## v1.21.4 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Graded nap cutoff:** “No nap past cutoff” keeps full points up to 10 minutes past the cutoff, then slides to none at an hour past (15 min over = 9 of 10, 30 min = 6, 45 min = 3), instead of 0 for any overrun. The detail says how far past it ran. The bridge nap is still exempt.

## v1.21.3 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Tighter header.** Phones: the title, Refresh, Settings and the version share the top row; the pills sit in one row below. A live Sheet shows as a Google Sheets icon with the last sync time (full label and date on long-press), the "Last synced" line is gone, and the script pill reads just "🔧 v1.2". Computers: the buttons stay on the title row.

## v1.21.2 — 2026-11-25 · Apps Script v1.2 (no script change)

- Score breakdown: one small pip per point (a 20-point part shows 20, a 10-point part 10; 100 in all) instead of one pip per 5 points.

## v1.21.1 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Clear a date:** every optional date field (a medication's *until*, the placement date, a viewer key's start date, report anchor…) has a ✕ to empty it, because phone date pickers often can't.
- **Save confirmation:** Settings shows "✓ Saved" after each change (they save as you type). Each medication has **✓ Save medication**, which checks it (name, a valid time, *until* not before *from*) and confirms, e.g. "Saved: Septra 2 ml at 19:30 from Nov 25, ongoing". The row also shows whether it's active.
- **Quick Log → Meds:** buttons for your scheduled medications and any logged in the last 60 days; one tap fills Notes (name and dose), Tags (the name) and a new **Dose** field, so the dose checks off the schedule.

## v1.21.0 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Medication schedule** (*Settings → Reminders → Medications*): name, dose, time(s), from, until (blank = ongoing) and a note, per child.
  - At dose time: a notification and a 💊 line in the Today banner with **✓ Given**; it turns red if still not checked off an hour later.
  - Today's plan lists each dose with ✓ Given, or the time it was given.
  - ✓ Given writes a `Meds` row: Notes "Amoxicillin 2 ml", Tags `amoxicillin`, Value `2 ml`. A Meds row typed in the Sheet or added by Gemini counts too if it names the medication.
  - Health → **Medications**: a 30-day strip (green given, red not checked, dashed today) and the dates not checked off. Counting starts from the *From* date.
  - The list is saved on the device; export the config to give it to other caregivers.

## v1.20.3 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Score pips:** the routine score breakdown (tap the score in the header, or any day) shows each part as pips, one pip per 5 points, 20 in all, with partly earned pips partly filled and parts not scored yet as dashed outlines. Points show as earned / possible (e.g. 8.3 / 10) instead of percentages.
- **Graded nap timing:** “Naps on schedule” gives full credit within 20 minutes of the planned start, then slides to none at 75 minutes off (a missed nap scores 0), instead of all-or-nothing at 45 minutes. The detail names the nap and how late or early it was.

## v1.20.2 — 2026-11-25 · Apps Script v1.2 (no script change)

- Quick Log: the water amount accepts 5 ml steps (it only allowed multiples of 10).

## v1.20.1 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Filter button:** filters open from a funnel button next to ⓘ on every section they apply to (all but Today), as a panel (from the bottom on phones). The funnel turns blue with a dot when something is filtered, and its tooltip says what (range, day type, hidden categories). The filter line at the top of the page is gone. Back or tapping outside closes the panel.

## v1.20 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Today ignores category filters:** the Today section has no filter bar, so it no longer applies the categories hidden on other sections. Today's entries and today's grid always show everything; Timeline and the analysis tabs still follow the filter line at the top.
- **Quick Log forms open at the top** instead of keeping the scroll position of the previous form or the button list.

## v1.19 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Leaner header:** only Refresh and Settings remain as buttons. Report, the guided tour, English / Français, dark mode and *Import CSV* (only when no Sheet is connected) are under **More** (bottom bar on phones, last item of the sidebar or tabs on a computer). Language and theme are also in *Settings → Display*.
- **Today's routine score in the header** (e.g. "Today 82 so far"), coloured like the calendar; tap it for the breakdown in the day panel.
- **Script update notice → pill:** an outdated Apps Script now shows as a small 🔧 pill beside the other warnings (tap for how to update) instead of a banner across the page.

## v1.18 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Snack button:** Quick Log always has 🍎 Snack; the 🍽 meal button still names the meal for the time of day (breakfast before 10:30, lunch until 14:30, snack until 17:00, then dinner). The meal form has Breakfast / Lunch / Snack / Dinner buttons to switch.

## v1.17 — 2026-11-25 · Apps Script v1.2 (no script change)

- **Vaccines from the booklet:** each not-yet-logged row of the Québec schedule has **✓ Log date**, which opens a Vaccine entry pre-filled with that visit's vaccines; set the date from the vaccination booklet and save.
- **Past measurements:** **＋ Past measurement** on the Growth card opens a Weight entry with an editable date (switch Category to Height or Head Circumference for the others), so the WHO curves can include measurements from before you started logging.

## v1.16 — 2026-11-25 · Apps Script v1.2 (no script change)

All of these read only what you already log (or your calendar); nothing new to record.

- **Suggested now** (Quick Log): the 2–3 entries you usually log at this hour or that today's plan expects, plus anything in progress.
- **Nudges** (Today banner): a nap, night or outing still "in progress" after hours; a meal or nap you log most days that isn't there yet by its usual time.
- **Bedtime routines follow bedtime:** a template step can be set in *minutes before bedtime*. The stock bath (45 min) and non-bath (30 min) routines now do this, and Baseline's weekday routines also apply on visit days, so a 19:00 visit-day bedtime moves bath night to 18:15.
- **Tomorrow card** (Today, from 15:00): when tomorrow has a calendar or logged visit, the template it will use, car naps, routines and bedtime(s), and how nights after past visits compared with home days.
- **Trends to watch** (Routine tab, and one line in the banner): three days running of more night waking, longer bedtime, later bedtime, less day sleep, less milk, or 3+ refused meals; fewer naps than planned on most of the last week (nap-transition hint). Age bands now include 12–18 months, 18–24 months (one nap), 2–3 years and 3 years +; your notes and routines are kept when you apply a band.
- **Vaccines · Québec schedule** (Health): 2, 4, 12, 18 months and 4–6 years from the date of birth, matched to your Vaccine rows. Banner reminder two weeks ahead; post-vaccine watch for 2 days (and a note about late reactions 1–2 weeks after the 12- and 18-month doses). Fevers (≥ 38 °C), health notes and difficult days logged afterwards are listed. *Settings → Reminders* to turn off.
- **Allergen upkeep** (Feeding): for each common allergen group already eaten, the last time it was offered and how often in 30 days; over a week shows in orange.
- **Teething and sleep** (Health → Teeth): night waking and day sleep for the two weeks before, the 3 days before and the 3 days after each tooth.
- **📋 Copy for AI** (Today's entries): the day's log as plain text with a short prompt, ready to paste into an AI assistant (share sheet on phones).
- **Guided tour** updated for everything since v1.6 (34 steps).

## v1.15 — 2026-11-25 · **Apps Script v1.2** (update needed)

- **Visits from shared calendars:** the script now reads every calendar ticked in your Google Calendar, including shared ones like a family calendar, instead of only your main one. A visit that's in two calendars counts once. To limit it, set `CALENDARS` to a list of names or IDs, e.g. `['primary', 'Famille']`.
- `checkCalendar` (▸ Run in the editor) now logs which calendars it read and, for each visit found, its title and calendar. That's visible only to you in the editor and never sent to the dashboard.
  - **To update:** paste the new `Code.gs` (keep your `SECRET` and `VIEWERS`), run `checkCalendar` once, then *Deploy → Manage deployments → ✏️ → New version → Deploy*. Same URL.

## v1.14 — 2026-11-25 · Apps Script v1.1 (no script change)

- **Today's entries:** the Today section lists everything logged today (newest first, 8 shown with *Show all*), each with ✏️ to fix or delete it right away; press and hold works too. Tap a row to open it in the day panel.

## v1.13 — 2026-11-25 · Apps Script v1.1 (no script change)

- **Version in the top right corner:** tap it for Settings → About & changes (what's new and the full changelog). Hover or long-press shows the dashboard and Apps Script versions.
- **Now button beside every time field** in Quick Log, for start and end times, on new entries and on edits (e.g. filling in when play or a nap actually finished).

## v1.12 — 2026-11-25 · Apps Script v1.1 (no script change)

- **ⓘ for section instructions:** how-to-read lines and legends under section titles (chart keys, column meanings, “tap a row to…”) fold into an ⓘ button at the top right of each card. Lines that carry numbers stay visible: check-in coverage and per-area counts, the cocooning week, teeth count, contacts in range, events matching the filters, bath target, and Today's plan.

## v1.11 — 2026-11-25 · Apps Script v1.1 (no script change)

- **End time buttons:** *now · −5 · −15 · −30 min · −1 h* under End time when ending a nap or feed, and on new entries that have a duration (naps, feeds, play, visits, family contact reply time).

## v1.10 — 2026-11-25 · Apps Script v1.1 (no script change)

- **Back button** (Android installed app and browsers): closes whatever is open on top first (report, Settings and other dialogs, Quick Log, More, the day panel, the phone filter panel, the tour), then returns to the previous section. It only leaves the app from the screen you started on. Closing something with its own ✕ keeps the history tidy, so you never need an extra Back press.

## v1.9 — 2026-11-25 · Apps Script v1.1 (no script change)

- **Poop consistency:** `Diaper - Poop` entries get Hard / Formed / Loose / Watery chips with small drawn icons, the four groups of the Brussels Infant and Toddler Stool Scale (BITSS, Bristol types 1–2 / 3–5 / 6 / 7). Stored as a tag (`hard`, `formed`, `loose`, `watery`). Health → Care tracking shows the mix for the range and notes 2+ hard or watery poops in the last 7 days.
- **Wet + poop** opens a short form (time, consistency, notes) and saves both rows; the consistency goes on the poop row only.
- **Quick Log times:** *now · −5 · −15 · −30 min · −1 h* buttons under Start time.
- **Water amounts:** 10 / 30 / 60 / 90 / 120 / 150 ml buttons, editable in *Settings → Targets*.
- **Time fields on a computer** are plain text boxes: type `930`, `14:45`, `2:15p` or `9h30`; ↑ / ↓ move by 5 minutes (Shift: 15). Phones keep the native picker.

## v1.8 — 2026-11-25 · Apps Script v1.1 (no script change)

- **Quick Log → 💧💩 Wet + poop:** one tap logs both diapers (a `Diaper - Wet` and a `Diaper - Poop` row at the same time), so wet and poop counts both stay right.

## v1.7 — 2026-11-25 · **Apps Script v1.1** (update needed for calendar visits)

- **Today's plan:** the Today section lists today's template as a schedule (time · what · notes), highlights what's happening now and what's next with a countdown, and shows the logged time next to what's done. Earlier items fold away. With a bridge-nap template, only the bedtime that applies today is shown.
- **Template notes and weekdays:** each target can carry notes and be limited to some days (`Mon, Thu, Sun`), e.g. bath-night vs non-bath routines. Stock *Baseline Home Day* gains the wind-down + milk steps and both bedtime routines (added to existing setups without touching anything you changed).
- **Visits from Google Calendar (Apps Script v1.1):** timed events with "visit" / "visite" in the title (not "home visit" or "cancelled") pick the early or late visit-day template before the visit is logged, line up the car naps with the real time, appear in the Today banner, and are listed as *Next visits* in Today's plan. Only dates and times leave Google; titles never do, and viewer keys get nothing from the calendar. Set `CALENDAR_ID = ''` to turn it off.
  - **To update:** paste the new `Code.gs` (keep your `SECRET` and `VIEWERS`), choose `checkCalendar` in the toolbar and click ▸ **Run** once to approve calendar access (it logs the visits it found), then *Deploy → Manage deployments → ✏️ → New version → Deploy*. Same URL.

## v1.6 — 2026-11-24 · Apps Script v1.0 (no script change)

- **New navigation.** Computer: a sidebar grouped as *Daily* (Today, Timeline, Check-ins), *Analysis* (Routine & Visits, Sleep, Feeding, Health & Growth), *Placement* (Birth Family) and *Data*. Phone: a bottom bar with Today, Timeline, a centre **＋** to log, Check-ins and **More** (every other section, plus Report, Settings and the tour). Medium screens keep top tabs, now with icons.
- **Today** is its own section: the live banner plus today's row on the 24-hour grid. **Timeline** holds the day-by-day history.
- **Filters** fold into one summary line (range, day type, search, hidden categories) that turns coloured when anything is filtered, with ✕ to reset. On a phone they open as a panel from the bottom; on a computer the category chips sit behind a 🏷 Categories button. No filters on the Today section.
- On a phone, the timeline's display options (rows/columns, sort, target overlay, legend) are behind **⚙︎ Display**.
- The end-of-day check-in reminder time is also in **Settings → Reminders** (it was only on the Check-ins tab).

## v1.5 — 2026-11-24 · Apps Script v1.0 (no script change)

- **Visit days follow the real visit time:** when an off-site visit starts 15 min to 4 h away from the template's visit time, the visit band and the car naps right before and after it slide by the same amount for scoring and the timeline overlay. Meals, the bridge nap, the cutoff and bedtimes stay put. The day panel shows the shift.
- **Bedtime range:** on a template with an optional bridge nap and two bedtimes (Late-Morning Visit Day: 19:00 without the bridge, 20:00 with it), any bedtime in between counts as on target. Skipping the bridge nap makes 19:00 the suggestion, not a penalty for a 20:00 bedtime.

## v1.4 — 2026-11-24 · Apps Script v1.0 (no script change)

- **Repeat & visit-day questions** (Family Contact tab): flags a topic the family asks again within 24 hours (the window is adjustable) and requests for photos, video or an update on a visit day, noting whether it came before, during or after the visit. “How did the visit go?” is not flagged.
- Flagged contacts show 🔁 / 🏠 in the contact log; the counts appear in the report's Family contact section.
- Optional **Mood** and **Question Type** Sheet columns are read for Family Contact rows (Mood fills the tone when Outcome / Rating is blank; Question Type fills basic / in-depth / follow-up when Tags has none).

## v1.3 — 2026-11-24 · Apps Script v1.0 (no script change)

- **Setup wizard:** choose English or Français on the first screen; features grouped by purpose (sleep & routine, feeding & health, placement & caseworker); a note on adding more children.
- **Guided tour** now covers fixing mistakes, the end-of-day check-in, family contact, cocooning, switching children, the language button, sharing with a caseworker and what's new. The adoption demo includes a week of example check-ins.
- **Duplicates clean-up:** the ⚠ panel shows each duplicate pair side by side, with buttons to delete either copy, or every suggested extra, from the Sheet. Deletes run bottom-up and check each row first, so the wrong row is never removed.
- README rewritten for GitHub; the Gemini schema is now in the repo as `docs/daily-log-schema.md`.

## v1.2 — 2026-11-24 · Apps Script v1.0 (no script change)

- **End-of-day check-in**: one form for language, emotional development, hunger & feeding, play, sleep and communication with the parents (the caseworker's weekly questions). Each area has quick-tap answers, a good / mixed / hard rating and a notes box. The form shows what the day's log already says and pre-fills today's family contacts. Saved as `Check-in - <area>` rows in the same Daily Log (one per area). Re-opening a day updates those rows.
- **Reminder** in the Today banner, plus a browser notification, from a time you choose until the day's check-in is done.
- **Check-ins tab**: which days are done (tap any day to fill it in or change it), and a running summary per area with your notes. Reports get an **Observations** section per area.
- **Communication agreement** (contacts per week, photos allowed) on the Family Contact tab, checked against the log in the tab and in reports.
- **Play** category with activity, who with and attention chips.
- Fixes: "Check-in" category names kept intact; answers like "5+ min" stored safely; the child chips and day squares now show their colours.

## v1.1 — 2026-11-24 · Apps Script v1.0 (no script change)

- **Family Contact** (adoption / placement path): log texts, calls, emails and video calls with the birth family from Quick Log (💬 Family contact), with chips for how, which way, who, what about (food, sleep, nap, teeth, photo request…), basic / in-depth / follow-up, and your response; tone in Outcome. End Time is when you replied (texts and emails) or when the call ended.
- **Family Contact tab**: contacts per day by channel, time of day, topics, kind of question and tone per week, typical reply time, photo requests, visit days vs other days, and the full contact log (press and hold to edit).
- Reports include a Family contact summary; viewer keys can leave the category out.
- Gemini schema v5: one complete document covering every column and category.

## v1.0 — 2026-11-24 · Apps Script v1.0

First numbered release. It includes everything built so far:

- **Fixing mistakes**: tap ✏️ in the day view, or press and hold (right-click on a computer) any entry in any tab, to edit or delete it. The change goes to that Sheet row and is stamped in *Edited At*; the original *Logged At* is kept. Reports count corrected entries. Corrections typed straight into the Sheet are stamped too. An edit is refused if the row changed in the Sheet since the last sync.
- **Several children**: a profile, schedule, routine score and reports for each child; a `Child` column in the Sheet; a switcher in the header with an **All** timeline; a child picker in Quick Log; viewer keys limited to one child, with other children's names removed from shared rows.
- **English / Français** for the whole app, reports included. Values written to the Sheet stay in English.
- **Sharing**: read-only viewer keys (e.g. for a caseworker). Categories are left out by the Apps Script itself, and the viewer sees a "Not included" line. **Cocooning** section for outings and guests during a settling-in period.
- **Phones**: installable (Install app / Add to Home Screen) and opens offline with the last synced data.
- **Setup**: wizard (birth, routine, or adoption / placement), guided tour, three demo families, metric or imperial units.
- **Newborns**: breastfeeding sides and timer, bottles, pumping and cluster feeds; diapers; growth on WHO percentile curves; tooth chart; temperature and vaccines.
- **Routine and reports**: routine score, calendar, before/after-visit analysis, two-week reports with saved copies and a real-time logging record.
- **Sheet**: live sync through your own Apps Script, Quick Log that writes to the Sheet, browser and phone (ntfy) reminders.
- **Version checks**: version numbers, the What's new popup, and a notice when the Apps Script needs updating.

### Before 1.0 (development builds)

| Build | What it added |
|---|---|
| b1 | Single-file dashboard, CSV import, Apps Script sync, timeline, sleep / nutrition / milestones views |
| b2 | Water, tags and outcomes; Today banner and reminders; Quick Log; printable report; ntfy add-on |
| b3 | Routine score, calendar, visit-cycle analysis, two-week caseworker reports, Logged At timestamps |
| b4 | Setup wizard, family paths, guided tour, demo families, newborn feeding, growth (WHO), teeth |
| b4.1 | Viewer keys, cocooning, French, installable app |
| b4.2 | Several children; editing and deleting entries |
