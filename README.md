# 🌙 CribSheets

<!-- The app's name lives in src/core/version.js (APP_NAME); the build keeps this heading, the manifest, sw.js and the Apps Script headers in step. -->

**Version 3.28.2** · [Changelog](CHANGELOG.md) · English / Français

*The baby log that spots the patterns.* A private, free log and dashboard for a baby's or toddler's sleep, feeding, development and daily routine. Your log lives in **your own Google Sheet**. The dashboard is a single web page you can host for free, install on your phone, and share with whoever helps care for your child.

No accounts, no app store, no subscription, and nothing sent to anyone's servers but your own Google Apps Script.

> **Try it first:** open `index.html` in a browser. The welcome page offers two ways in: **Set up for your child** (about a minute: name and age, path, units, the features you want), or **Take the tour** with example data (a newborn's first weeks, an older baby's routine, or an adoption placement with visits). Nothing is saved while you explore; a bar at the top lets you set up for real whenever you're ready.

---

## Who it's for

The setup wizard picks one of three starting points. Every feature can be switched on or off later in *Settings → Child & features*.

| Path | Starts with |
|---|---|
| 👶 **Birth / newborn** | Breastfeeding (side and timer), bottles, pumping (left / right, where it went) and the **milk stash**, diapers, tummy time, growth on WHO curves. No fixed schedule needed. |
| 🗓️ **Routine (6 months +)** | Nap schedule and wake windows, meals and new foods, outings, routine score, growth and teeth, books and stories, grooming and creams. Screen time and potty training are offered at 18 months. |
| 🏡 **Adoption / placement / foster** | Everything in Routine, plus visits and handovers (with who was there), contact with the birth family, a daily check-in, cocooning, placement money (ADP, stipend, mileage, QPIP) and reports for caseworkers. Breastfeeding options stay hidden. |

**A good fit if you** like seeing patterns, want several caregivers logging into one place, need printable summaries for a pediatrician, daycare or caseworker, or prefer to own your data.

**Probably not the right fit if** you want a polished app with zero setup. Commercial baby trackers start faster; this one trades a 10-minute setup for privacy, flexibility and deeper analysis.

Suggested targets come from your child's age and are updated as they grow; the dashboard asks before changing anything. **Adjust them with your pediatrician.** Growth percentiles use the WHO Child Growth Standards (birth to 2 years) as a reference. The dashboard shows patterns in what you log; it is not medical advice.

---

## Features

**Every day**
- **Today banner:** what's happening now (asleep or awake, and for how long; current feed and side), the next nap window based on today's actual wake-up, what's coming up, and today's totals against your targets.
- **＋ Quick Log:** one-tap buttons that write straight to the Sheet: start/end a nap, bedtime, milk (type: formula / breast milk / cow's milk, and who gave it), food, diaper, water, meds, brush teeth 🪥, measurements, temperature, milestone, drop-off / pick-up, visits and guests (with who was there), family contact, stories 📚, screen time 📺, grooming and creams 🧴, potty 🚽 and pumping. **Tap** opens the form; **press and hold** logs it right now (with undo). A blank end time fills in from the start plus how long that usually lasts. It works offline and sends entries when you're back online.
- **Food suggestions:** at meals and snacks, the foods she's had recently or often are one tap away, and typing shows matches. The list builds itself from what you log.
- **🔍 Search everything:** the magnifier in the header (or `/`, Ctrl/⌘-K) finds features, settings, entries, notes, foods, money and reports, in English or French, with typos and synonyms (“teeth” finds the tooth chart, brushing and teething). A result takes you straight there.
- **Charts lead to the day:** tap a bar or point (twice on a phone) to open that day's entries; the day panel has Entries / Summary tabs and a jump to the timeline.
- **Coming up:** calendar visits, home visits and appointments for the next 60 days, with today in green and tomorrow in amber; the evening before a visit, a card with tomorrow's wake time and the rest of the day folded.
- **Sleep music:** a one-tap 🎵 link to your nap or bedtime playlist around those times (dismissable).
- **Coming from Huckleberry?** *Settings → Backup & sync → Import a Huckleberry export* reads its CSV (sleeps, feeds, bottles, diapers, pumping, growth, meds…), shows what will be added, and merges it with what you've already logged here: anything already in the log is skipped, so importing twice adds nothing.
- **Fix mistakes:** press and hold any entry in any tab (right-click on a computer) to edit or delete it. The change is stamped *Edited At*; the original *Logged At* time is kept.
- **Medications:** set a regular medication (dose, time, until when or ongoing) and get a reminder with a one-tap **✓ Given** check-off, plus a 30-day history.
- **Reminders:** browser notifications before naps, meals and feeds, plus optional lock-screen phone reminders through the free *ntfy* app.

**Sections** (a sidebar on a computer; on a phone, a bottom bar with Today, Timeline, ＋ Log, Insights and More)
| Section | What it shows |
|---|---|
| 📅 Today | The live banner (asleep or awake, next nap window, today's totals), **today's plan** from your template folded to *just happened / now / next* (the full schedule one tap away), and upcoming calendar visits; **today's entries** with ✏️ to fix any of them; and today on the 24-hour grid. |
| 🗓️ Timeline | Every day on a 24-hour colour-coded grid with your schedule targets overlaid. Click a day for the full breakdown. On a phone, the date shows today in green and a Today » button jumps back. |
| 📆 Calendar | A month of what's scheduled: family visits (from your Google Calendar or as logged), home visits and appointments, vaccines due and the birthday; tap a day for its list, and *Coming up* for the next three weeks. Weeks start on the day you choose in Settings → General. |
| 📊 Routine & Visits | **Trends to watch** (three-day shifts in sleep or eating, nap-transition hints), daily **routine score** (how closely the day followed *your* routine), plain-language findings, and on the placement path: before / during / after-visit analysis, visit-by-visit table, **who was there** (each person's visits against the others), **guests** (family and friends, at home or at their place), cocooning. |
| 😴 Sleep | Sleep per day, wake windows against your targets, which days lead to calmer nights, the last wake window that gives the easiest bedtime, and the effect of outings, visits and car rides. |
| 🍼 Feeding | Newborn feeds (gaps, longest stretch, left/right balance, cluster feeding), milk by time of day and this week's mix of milk types and who gave the bottles, fluids, **pumping** (left / right, per day, where it went) and the **milk stash** (fridge and freezer bottles, oldest first, with CDC storage times and a nudge to update it after a bottle), foods offered and accepted, **allergen upkeep** (when each allergen group was last offered), allergen groups, **bath cadence** (a bath every 2 nights by default, counted from the last one, optionally not on visit days; and how bath nights compare). |
| 🩺 Health & Growth | In tabs: milestones, **growth** (WHO percentiles; values that look off are flagged with a “did you mean…?” fix, and impossible ones are caught before saving), health notes and temperatures, **teeth** (tooth chart, teething vs sleep), meds, the **Québec or Ontario vaccine schedule**, and care: **oral hygiene** (brushing per day and streaks), **grooming** (nails with the tool used, haircuts, hair washes) and **creams** (how many times a day, check-offs, a 14-day strip, changing or stopping a cream and why). |
| 📝 Check-ins | The **end-of-day check-in** (see below): which days are done and a running summary per area. |
| 💬 Birth Family | Visits in person (how often, time together, who came, how calm the drop-offs were) next to texts, calls and emails with the birth family: per day, time of day, topics, basic / in-depth / follow-up, reply times, tone, how it compares with the communication agreement, and questions asked again or photo / update requests on visit days. |
| 🗂️ Data | One row per day and the full event log, sortable, with CSV export. |
| 📚 Books & stories | Stories per day by moment (bedtime, before a nap, daytime…), the share read at bedtime, books in the rotation, her favourites with stars (Copy, for grandparents), and **A reader growing**: when she first listened, turned pages, pointed, named things, read along or picked the book herself. |
| 📺 Screen time | Minutes per day against a limit by age (Canadian Paediatric Society guidance, or your own), what she watches, on what, and her mood; video calls aren't counted and background TV counts half. **Greatest hits** with stars and a link that opens the show or video. Offered at 18 months. |
| 🚽 Potty | Tries, successes and accidents per day, asked vs prompted, dry nights, and a reminder every so often. Offered at 18 months. |
| 📖 The story so far | Day summaries read like a book: a page per day, a chapter per week, pages that turn under your finger, and a bookmark where you left off. |
| 💰 Money | Expenses and income; on the placement path the **ADP** ($5 a day, receipts only, mixed receipts across types, a month-end tally, the running **balance** set aside in the TFSA, and a numbered **ADP report** to match the receipt scans), the monthly stipend (prorated, in two deposits: fixed fees on the 1st, the rest on the 15th), mileage with Google Maps distances and automatic visit trips, QPIP weeks per parent, and a claim report. |
| 🏆 Badges | 51 tiered badges from what you already log (diapers, sleep, foods, streaks, brushing, guests, stories, nails, potty, the milk stash…), plus **Trophy Case**, whose fixed tiers keep growing as new badges arrive. Each has a ring to the next tier and its dates; badges that can't apply to your path never show. Earlier achievements are counted back through the whole log. Press and hold to hide one. Never shared with viewer keys or reports. |
| 📈 Stats | All-time totals and records (best routine score, longest nap, busiest days, most-read book, most-watched show…), who logged what, and **app use**: time in the app, opens and refreshes per person and per phone or computer. |

**End-of-day check-in** (placement path; can be turned on for anyone): a short evening form covering language, emotional development, hunger and feeding, play, sleep, and communication with the birth parents. Each area has quick-tap answers for what can be counted, a good / mixed / hard rating, and your own words. The form shows what the day's log already says, and a reminder appears until it's done. It builds a reliable day-by-day record, and reports turn it into an **Observations** section.

**Reports:** printable / PDF summaries for any period, or two-week caseworker reports with an "all visits to date" option. They cover sleep, feeding, growth, teeth, family contact, observations, milestones, appointments, a day-by-day table and your comments. Save an unchangeable copy of each report you submit. Reports say how many entries were corrected and how many were logged in real time.

**Notes in the app's language:** notes typed in English show in French when the app is in French (and the other way round), translated once by Google Translate through your own Apps Script and kept in a *Translations* tab; reports say when notes are translated and can switch back to the originals. Private notes are never translated.

**Doctor visit summary:** *Report → 🩺 Doctor visit* turns the log since the last appointment into one or two printed pages for the pediatrician: growth with WHO percentiles, sleep against the range for her age, feeding, diapers, fevers / medications / vaccines, mood, milestones and patterns, each compared with the period before, then creams in use and how regularly they were applied, then your questions for the doctor (with suggestions from the log). Also one tap from an appointment that's today or tomorrow. Never includes private notes, family contact or visit details.

**Families**
- **Several children:** add children in *Settings → Child & features*. Each gets their own profile, schedule, score, reports and check-ins. Switch between them in the header; **All** stacks everyone's days on one timeline.
- **Sharing:** *Settings → Sharing & viewers* creates **read-only viewer keys** (e.g. for a caseworker). A viewer key can be limited to one child and can leave categories out. That filtering happens in your Apps Script before anything leaves Google, and the viewer sees a "Not included: …" line so nothing is silently missing.
- **English / Français:** the whole app and its reports. Browsers set to French open in French.

---

## Quick start

### 1. Just look (1 minute)
Open `index.html` in Chrome, Edge, Firefox or Safari and pick "Explore with example data".

### 2. Use a CSV (no Google account)
Make a spreadsheet with the columns below, export it as CSV and drag it onto the dashboard.

### 3. Live Google Sheet (recommended, about 10 minutes on a computer)
1. **Create the Sheet.** Easiest: **[make a copy of the template Sheet](https://docs.google.com/spreadsheets/d/1_SqZC-ntwuU4Quo3q5gxOKk_gS4fthuISEdzy1mq-ZI/copy)** (also in *Settings → Setup guide*); it has everything below ready. Or make your own: a Google Sheet with a tab named exactly **`Daily Log`** and these headers in row 1:
   `Date | Start Time | End Time | Duration (min) | Category | Milk (oz) | Notes | Water (ml) | Tags | Outcome / Rating | Value`
   (Metric users can name the milk column `Milk (ml)`. Missing columns like `Child`, `Logged At` or `Edited At` are added automatically when needed.)
2. **Add the script.** In the Sheet: *Extensions → Apps Script*. Delete whatever is in `Code.gs`, paste [`apps-script/Code.gs`](apps-script/Code.gs) (or *Copy script* in *Settings → Setup guide*). There's nothing to edit in it. Set the time zone under ⚙️ *Project Settings*. Save.
3. **Deploy it.** *Deploy → New deployment →* ⚙️ *Web app*. Execute as **Me**; Who has access: **Anyone** (the script rejects anything without your secret). Approve the permissions; on "Google hasn't verified this app", choose *Advanced → Go to … (unsafe)*, which is expected for your own script. Copy the **Web app URL** (ends in `/exec`).
4. **Optional: visits and appointments from your calendar.** Appointments (doctor, dentist, CLSC, vaccine… in the title) are offered once in the Today banner ("Is this for her?"); the ones you accept pick a morning, midday or afternoon appointment day. Their title and calendar name are sent to your own dashboard for that question, never to viewer keys; set `APPOINTMENTS = false` in the script to turn it off.
   **Naming tip:** what an event is depends on the part before a dash, so you can add who's coming after it. *"Visite parents et Ava - Julie"* is an off-site family visit; *"Home visit - Marie (TS)"* or *"… à domicile"* is a visit at home (your usual day, no car naps); *"Pédiatre - vaccins 18 mois"* is an appointment.
   **Visits:** If off-site visits are in your Google Calendar (your own or a shared one, like a family calendar) with "visit" or "visite" in the title, choose `checkCalendar` in the Apps Script toolbar and click ▸ **Run** once to approve calendar access. The dashboard then picks the visit-day template ahead of time. Only dates and times are read. Set `CALENDAR_ID = ''` in the script if you don't want this.
5. **Optional: timestamps.** In the Apps Script toolbar choose `markExistingRows` and click ▸ **Run** once. From then on every row records when it was entered (*Logged At*) and when it was corrected (*Edited At*).
6. **Connect.** Dashboard → ⚙️ *Settings → Data source*: paste the URL and tap **Save & sync**. Leave the secret blank: this phone creates one and stores it in the script (*Script properties*), never in the code.
7. **Add the other caregivers' phones.** *Settings → Data source → Connect another phone* gives a link. Send it **privately** (it works like a password); opening it on their phone connects it. Shared settings then come from the Sheet (see below), so later changes reach everyone.

---

## Put it on your phone

Host the dashboard on **GitHub Pages** (free):

1. Create a **public** repository. That's fine: the page contains no data and no secret.
2. Upload `index.html`, `manifest.webmanifest`, `sw.js` and the icon files (`icon-192.png`, `icon-512.png`, `icon-maskable.png`, `apple-touch-icon.png`).
3. *Settings → Pages →* deploy from the `main` branch, `/ (root)`. After a minute you get `https://<you>.github.io/<repo>/`.
4. **Android:** open the link in Chrome → ⋮ → **Install app**. **iPhone:** Safari → Share → **Add to Home Screen**, then open it from the icon and paste the *Connect another phone* link in *Settings → Data source → Got a connect link?* (the Home Screen app keeps its own storage, so tapping the link would only connect Safari).

It installs like an app, opens offline with the last synced data, and picks up new versions automatically. To update, replace `index.html` in the repo.

---

## The Sheet format

One row per event. Only **Date** and **Category** are required.

| Column | Example | Notes |
|---|---|---|
| Date | `2026-11-21` | The day the event started |
| Start Time | `20:05` | 24-hour. Blank = an all-day record (milestone, check-in) |
| End Time | `06:50` | Blank = instant (bottle, diaper). Earlier than the start = ran past midnight |
| Duration (min) | `65` | Optional, calculated automatically |
| Category | `Sleep - Nap` | See below |
| Milk (oz) | `4.5` | Milk, Bottle and Pump rows |
| Notes | `Fell asleep fast` | Anything |
| Private Notes | `Worried after the call` | *Optional (Settings → General → Private notes).* For the family only: never in reports or exports, and never sent to viewer keys (removed by the Apps Script, v1.8+) |
| Water (ml) | `90` | Optional |
| Tags | `eggs, toast` | Comma-separated: foods, moods, breastfeeding side, contact details… |
| Outcome / Rating | `Ate Well` | Meals: Ate Well / Partial / Refused · Sleep: Easy / Fussy / Rough · Health: Monitor / Resolved / Follow-up Needed · and more |
| Value | `7 lb 8 oz` | Measurements: weight, length, head, temperature |
| Child | `Ava` | Only with several children: a name, several separated by commas, or `all` |
| Present | `Mom, Dad, Social worker 1` | Visits and guests: who was there (added automatically on first use) |
| Given By | `Dad` | Milk and bottles: who fed her; stories: who read (added automatically on first use) |
| Content | `Goodnight Moon` | Stories: the book · screen time: the show or video (added automatically on first use) |
| Episode, Link | `S2 E4`, `https://…` | Screen time: the episode, and a link that opens it |
| Left, Right | `2.5`, `3` | Pumping: amount from each side (the Value is the total) |

**Categories understood out of the box:** Sleep - Night, Sleep - Nap, Sleep - Car Nap, Awake / Restless, Breastfeed, Bottle, Pump, Milk, Water, Breakfast, Lunch, Dinner, Snack, Tummy Time, Play, Bath, Car Ride, Visit, Home Visit, Outing / Excursion, Guest, Family Contact, Handover, Medical / Appointment, Health / Incident, Vaccine, Temperature, Weight, Height, Head Circumference, Tooth, Milestone, Behaviour, Diaper - Wet, Diaper - Poop, Diaper - Wet + Poop, Meds, Brush Teeth, Story Time, Screen Time, Grooming, Potty, and the `Check-in - …` rows written by the check-in form.

You can invent your own (`Daycare`, `Swim class`…). New categories are picked up automatically with their own colour, and typos like `Sleep - Npa` are flagged rather than silently counted.

### Shared settings: the Config, Medications and App Use tabs

The script creates the other tabs the first time a dashboard syncs with it; you don't need to prepare them. The first device to sync copies its current settings in.

- **Config:** one row per setting (`Key`, `Value` as JSON, `Updated At`, `Updated By`). Child profiles (`child:<id>:profile`), targets, day templates, scoring, the family-contact rules, check-in time and similar. Change these from the dashboard; the JSON is there so nothing is lost.
- **Medications:** one row per medication (`Child`, `Name`, `Dose`, `Times`, `From`, `Until`, `Note`). Fine to edit by hand: several times are separated by commas, dates are `YYYY-MM-DD`, blank *Until* means ongoing.
- **App Use** (Apps Script v1.16): one row per phone or computer per day (opens, refreshes, minutes, entries) for the Stats page. Never sent to viewer keys.

Every device applies changes made elsewhere on its next sync and pushes its own changes a moment after you make them. Language, theme, filters, reminders and *Who am I* stay on each device. View-only keys never receive these tabs. Don't let an AI assistant write to them.

**Turning written notes into rows with an AI assistant?** The full spec of every column, category, tag and outcome, with examples, is in [docs/daily-log-schema.md](docs/daily-log-schema.md). Paste it into your assistant's instructions.

---

## Files

| File | What it is |
|---|---|
| `index.html` | The whole dashboard. Contains **no personal data**; safe to publish. |
| `manifest.webmanifest`, `sw.js`, `icon-*.png`, `apple-touch-icon.png` | Make it installable on phones and usable offline |
| `apps-script/Code.gs` | Google Apps Script for your Sheet: read (sync), Quick Log writes, edits and deletes, timestamps, read-only viewer keys, planned visits from Google Calendar, note translations, app use (v1.16), batch imports (v1.17) |
| `apps-script/Reminders.gs` | *Optional.* Lock-screen phone reminders through ntfy.sh (v2.2): naps, meals, bedtime routines (the bath routine on bath nights), visits and medication doses, following the same day template as the dashboard (calendar visits and appointments included) and reading templates and medications from the Sheet's Config and Medications tabs. Copy it from *Settings → Reminders* (topic filled in), add it as a second script file named `Reminders`, run `installReminderTrigger` once, subscribe in the ntfy app. Needs `Code.gs` v1.5. |
| `README.md`, `CHANGELOG.md` | This file and the version history |

`Code.gs` holds no secret: it lives in each family's *Script properties*. **Never commit** your Web app URL, a connect link or an exported config file.

---

## Working on the code

`index.html` is **built**; don't edit it by hand. The source is in `src/`, split by concern, and `node tools/build.js` (or `./build.sh`) joins the files in the order listed in `src/BUILD_ORDER` into one self-contained page, so the app keeps working as a single file on GitHub Pages with no bundler or dependencies.

| Folder | What's in it |
|---|---|
| `src/shell/` | The page's HTML skeleton and styles |
| `src/core/` | Version, constants, default settings, settings storage, categories, utilities |
| `src/i18n/` | French translations, language switching, the in-app changelog |
| `src/data/` | Parsing Sheet rows, loading (demo, CSV, Sheet, offline queue), Quick Log writes, WHO tables |
| `src/analytics/` | Per-day metrics, templates, routine score, visit cycle, foods |
| `src/views/` | One file per section: today, timeline, sleep, nutrition, health, patterns, data |
| `src/features/` | Medications, smart suggestions, reports, family contact, check-ins, kids, growth & teeth, cocooning… |
| `src/quicklog/` | The Quick Log panel and editing entries |
| `src/ui/` | Navigation, swipes, day panel, filters, ⓘ buttons, Back button, charts |
| `src/settings/`, `src/onboarding/`, `src/boot/`, `src/sync/` | Settings panes, setup wizard and tour, event wiring and start-up, shared settings in the Sheet |
| `apps-script/Code.gs` | The Apps Script, also inlined into the page at build time (Settings shows and copies it) |

The files share one global scope and run top to bottom in `BUILD_ORDER`, so a new file goes after anything it uses at load time. The build refuses to run if a file in `src/` isn't listed, or if `Code.gs` holds a secret instead of reading it from Script Properties.

**Releasing:** bump `APP_VERSION` and add an English + French entry at the top of `src/i18n/changelog.js`, mirror it in `CHANGELOG.md`, build, test, commit. Bump `SCRIPT_VERSION` (in `Code.gs`) and `REQUIRED_SCRIPT` (in `src/core/version.js`) only when the script changes.

**Tests:**
- `node tests/apps_script.test.js`: runs `Code.gs` against an in-memory Sheet (append, end, edit, delete, Config and Medications tabs, calendar appointments, claiming, viewer keys, translations).
- `node tests/reminders.test.js`: runs `Reminders.gs` with `Code.gs` (which day template, routines on their nights, quiet while asleep, calendar visits and appointments, medication doses and nudges).
- `python tests/badges.py`: badge rules, retroactive dates, catch-up toasts, the unlock pop-up, hiding, and that viewer keys get none.
- `python tests/smoke.py`: opens the built page in Chromium (Playwright): every section in three family setups, English and French, phone and computer, without errors; Quick Log, score sliders, filter buttons, the whole tour, the day panel and phone swipes. Setup: `pip install playwright` then `python -m playwright install chromium`.

## Privacy

- Your log lives in **your** Google Sheet, read through **your** Apps Script and protected by your secret.
- Settings and a cached copy of the data stay in **your browser** (*Settings → Backup → Reset* clears them).
- The page loads two open-source libraries (Chart.js, PapaParse, both MIT) from a public CDN; no data is sent with those requests. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- Viewer keys only ever receive the rows you allow, filtered on Google's side, and never the *Private Notes* column.

---

## Updating

- **The dashboard:** replace `index.html` in your repo. Everyone gets the new version on their next open, with a short "What's new" note.
- **The Apps Script** has its own version number and changes less often. When a release needs it, the dashboard shows a 🔧 notice. Use **Copy script** in *Settings → Setup guide*, paste it over everything in `Code.gs`, Save, then *Deploy → Manage deployments →* ✏️ *→ Version: New version → Deploy* (same URL). The web app keeps running the last deployed version until you do, even if the editor has the new code. The secret and viewer keys aren't in the code, so nothing is lost. *Settings → Data source → Check connection* confirms which version the web app runs.

## Troubleshooting

- **"Did not return JSON":** the deployment isn't set to *Anyone*, or you pasted the editor URL instead of the `/exec` one.
- **"Unauthorized: token mismatch":** this phone's secret doesn't match the script's. Open a *Connect another phone* link from a phone that works.
- **"Already connected to another phone":** someone connected first. Use their *Connect another phone* link. To start over: ▸ Run `resetConnection` in Apps Script.
- **Still told to update after pasting the new script:** you need to deploy a **new version** (*Manage deployments → ✏️ → Version: New version*); saving the code alone doesn't change what the web app runs. In Apps Script, ▸ Run `diagnose` to see the version in the editor.
- **Quick Log says "saved on this device":** no Sheet is connected or you're offline; entries are sent on the next sync.
- **"That row has changed in the Sheet":** someone edited the same entry since your last sync. Refresh and try again.
- **No notifications:** they need the page served over `https://` (GitHub Pages works). On iPhone, add it to the Home Screen first.
- **Times off by a few hours:** set the time zone in Apps Script *Project Settings* and in the Sheet (*File → Settings*).
- **A ⚠ badge in the header:** click it to see rows that couldn't be read cleanly (missing date, typos, unknown child names). **Duplicates** (a copy that adds nothing) are listed side by side, with a button to delete the extra copy (or all suggested extras) from the Sheet. Entries **logged twice** with different details (e.g. both of you noting dinner) are both kept and can be merged into one, keeping both notes.

## License

Copyright © 2026 Michael Tavares. All rights reserved: see [LICENSE.md](LICENSE.md). The source is public to view, not to reuse. Third-party components (Chart.js, Papa Parse: MIT) and data (WHO Child Growth Standards) keep their own terms: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Where the code comes from

`src/` is generated from the CribSheets app's code (a private repo) by its `tools/sync-web.js`, so the web edition and the app share every fix. Edits made here directly would be overwritten by the next sync.
