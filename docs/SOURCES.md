# SOURCES.md — event sources for the games still missing

A source assessment for the games named in `docs/FEEDBACK.md` § P1 that still have no adapter,
plus § 12, a sweep of thirteen Game8 hubs, and § 13, one URL offered for Honkai Impact 3rd —
both asked for separately on 2026-08-19.
Written 2026-08-18. **Acted on 2026-08-19**: four of the games below were built, one turned out to be
blocked rather than merely awkward, and the rest were declined. Each section keeps its original
reconnaissance and carries its outcome at the top, because the reasoning is what stops the next pass
re-deriving it.

What changed on 2026-08-19, in one paragraph. **Built:** Girls' Frontline 2 (`iopwiki`, new parser),
Stella Sora (`stellasorawiki`, new parser), Chaos Zero Nightmare (`game8`, no parser work) and
Umamusume (`game8`, after widening its section and column vocabulary). **Built on 2026-08-19 after the
permission was read in a browser:** Nikke, whose `robots.txt` turned out to be the standard Fandom
file. **Declined:** Punishing: Gray Raven, Guardian Tales, Azur Lane and
Aether Gazer, all as proposed. One thing not on the original list also came out of the pass: the
**Infinity Nikki source is stale** and has no reachable replacement — see § 11. Later the same day a
second, unrelated request added § 12: thirteen Game8 hubs checked for a schedule page, of which
**MementoMori** needs no parser work at all and **Fire Emblem Heroes** has the best data in that
sweep behind a shape the parser does not read. The other eleven are declines.

Verdicts here are proposals. Once one is acted on — built or declined — the *decision* belongs in
`AGENTS.md` § Scraping conduct, whose table exists so a source is not re-litigated every pass and
which `.github/ISSUE_TEMPLATE/feature_request.yml` points readers at. This file is the working, not
the ruling.

## Method

Every page below was fetched from this machine with the refresh runner's own `User-Agent`
(`gacha-event-tracker/1.0 (+https://github.com/StereotypicalCat/gacha-event-tracker)` — the contact
URL at the time; the repo has since moved to Gitea and the runner now sends that address instead),
one or two requests per host, `robots.txt` first. No browser-shaped headers, no proxy, no JS execution —
anything that only answers a browser is treated as closed, per the `uma.moe` precedent. Where an
existing parser could plausibly read a page, it was run against the fetched bytes offline
(`src/ingest/parsers/index.ts`) rather than guessed at.

Two things this method cannot tell you, and both matter:

- **Whether a host answers the CI runner.** This is a property of the runner's address, not of the
  page, so it has to be re-established whenever that address changes — and it just did: CI moved from
  GitHub Actions to a Gitea runner (`AGENTS.md` § Scraping conduct). **Everything in this bullet
  below is evidence about the old GitHub address.** Treat it as the prior, not the current state,
  until a cycle has run on Gitea.

  game8.co did not answer the GitHub runner. The only hard evidence we held was what CI had actually
  committed: `git log` on `snapshots/` shows `github-actions[bot]` landing **arknights.wiki.gg**,
  **endfield.wiki.gg** and **bluearchive.wiki** (Miraheze). Fandom sources never refreshed in CI,
  because `robots.txt` itself is challenged from a datacentre address and the gate fails closed — and
  as of 2026-08-19 that challenge covered every Fandom wiki from *any* address tried here, not just
  CI's. Of the 2026-08-19 additions, **Stella Sora** is Miraheze and so was the one likely to refresh
  in CI; **IOP Wiki** is permissive but unproven; **Chaos Zero Nightmare** and **Umamusume** are
  game8 and were therefore blind in CI by construction.

  The Gitea runner is served where GitHub's was not: `git log` on `snapshots/` (e.g. `39958fa`) and
  scheduled run 3222 (2026-12-14) confirm `gitea-actions[bot]` landing HTTP `200` snapshots across
  all `game8.co` event and redeem-code sources as well as the Fandom `api.php` sources (under
  `--assume-robots-on-403`). Keep the old GitHub evidence above on record so any future runner move
  is re-measured rather than assumed.
- **Whether a page will still look like this in six weeks.** Each recommendation below names the
  assertion `canParse` should make, so a redesign fails the source loudly instead of emptying a lane.

## Where P1 stands

| Game | Status |
|---|---|
| Arknights, Reverse: 1999, Blue Archive, Persona 5X | **Built** (2026-08-17/18) |
| **Girls' Frontline 2, Stella Sora, Chaos Zero Nightmare, Umamusume** | **Built** (2026-08-19) |
| Nikke | **Built** (2026-08-19), once the `robots.txt` was read in a browser — see § 3 |
| Azur Lane | Declined on conduct (`azurlane.koumakan.jp` `ai-input=no`), and both Fandom alternatives are dead archives |
| Punishing: Gray Raven | **Built** (2026-09-12) on `karendar.com` — see § 6 |
| Guardian Tales, Aether Gazer | Declined — see §§ 7, 9 |
| Infinity Nikki | **Rebuilt** (2026-08-19) on `infinity-nikki.fandom.com` at day precision, replacing a Game8 page stale since August 2025; recorded **lapsed** (2026-12-14) after Version 2.10 ended 2026-11-26 — see § 11 & below |
| Silver Palace | **Built** (2026-12-14, launch day) on Game8 (`archives/649867` events, `648087` banners, `642430` codes) — see § 10 |
| Honkai Impact 3rd | **Built** (2026-08-27) on `arustats.com`, and the only lane here whose dates are **estimates** — see § 14 |
| Genshin Impact (Fandom) | **Built** (2026-09-12) on `genshin-impact.fandom.com`, second source for a blind lane — see § 15 |
| hololive Dreams | Built (2026-08-18) on `holodori.wiki`, which **lapsed** after 19 Sep 2026; no fetchable replacement exists — see § 16 |

## Summary of findings

| Game | Best source found | Parser | Refreshes in CI? | Verdict |
|---|---|---|---|---|
| Girls' Frontline 2 | `iopwiki.com/wiki/GFL2_Events` | new (`iopwiki`) | likely (permissive robots, unproven) | **BUILT** 2026-08-19 — best data quality of anything here |
| Stella Sora | `stellasora.miraheze.org/wiki/Main_Page` | new (`stellasorawiki`) | yes (Miraheze proven) | **BUILT** 2026-08-19 — banners only, from the main page |
| Nikke | `nikke-…-international.fandom.com/api.php?…page=Event` | `fandom`, third template | **no** — Fandom robots fails closed | **BUILT** 2026-08-19 — story events *and* dated pickup banners, with an evidenced reset clock |
| Chaos Zero Nightmare | `game8.co/games/Chaos-Zero-Nightmare/archives/559899` | **existing** `game8` | **no** — game8 202s the runner | **BUILT** 2026-08-19 — no parser work, fixture-only lane |
| Umamusume | `game8.co/games/Umamusume-Pretty-Derby/archives/536311` | `game8` + section and column vocabulary | **no** | **BUILT** 2026-08-19 — cost more than "two header words"; see § 5 |
| Punishing: Gray Raven | `karendar.com` | new (`karendar`) | yes (Cloudflare / open robots) | **BUILT** 2026-09-12 — 57 active events across week/ongoing/upcoming, exact UTC timestamps |
| Guardian Tales | `guardian-tales.fandom.com/wiki/Events` | — | — | **Decline** — wiki stopped dating events in 2025 |
| Azur Lane | none | — | — | **Still declined** — the Fandom alternatives are 2021 archives |
| Aether Gazer | — | — | — | **Do not build. The game is shutting down.** |
| Silver Palace | `game8.co/games/Silver-Palace/archives/{649867,648087}` (+ `642430` codes) | `game8` (`Details`-column reader) + `game8-code-table` | yes (on Gitea runner) | **BUILT** 2026-12-14 — launch events, limited banners, and 6 launch codes |
| Zenless Zone Zero (Fandom) | `zenless-zone-zero.fandom.com/api.php?…page=Event` | `fandom`, fifth template | yes (via `api.php`) | **BUILT** 2026-12-14 — second ZZZ event source when Game8's ZZZ table went stale after Dec 1; Game8 keeps priority 10 |
| Genshin Impact (Fandom) | `genshin-impact.fandom.com/api.php?…page=Event` | `fandom`, fifth template | yes (via `api.php`) | **BUILT** 2026-09-12 — adds 11 events Game8 missed; Game8 priority preserves localStorage IDs |
| Star Rail — Nameless Honor | `honkai-star-rail.fandom.com/api.php?…page=Nameless_Honor` | new (`fandomtable`) | yes (via `api.php`) | **BUILT** 2026-10-16 — the pass window as one `other` event, day precision |
| ZZZ — New Eridu City Fund | `zenless-zone-zero.fandom.com/api.php?…page=New_Eridu_City_Fund` | existing (`fandomtable`) | yes (via `api.php`) | **BUILT** 2026-10-16 — the live fund run as one `other` event, day precision |
| Infinity Nikki — Mira Journey | `infinity-nikki.fandom.com/api.php?…page=Version` | new (`fandomversion`) | yes (via `api.php`) | **BUILT** 2026-10-16 — the current version's window as one `other` event, on the owner's in-game confirmation; day precision |
| hololive Dreams | `holodori.wiki/wiki/Events` (still) | `holodoriwiki` | yes, but nothing new to fetch | **LAPSED** 2026-10-14 — NamuWiki is behind a Cloudflare challenge, the official site posts no events, Game8 has no page |

---

## 1. Girls' Frontline 2: Exilium — BUILT 2026-08-19

**Source:** `https://iopwiki.com/wiki/GFL2_Events` (IOP Wiki, the Girls' Frontline universe wiki)

**Conduct.** `robots.txt` is two lines — `User-agent: *` / `Crawl-Delay: 20` — with no `Disallow`
anywhere and no named-agent block. No `Content-Signal` header. Our 6-hour floor is three orders of
magnitude inside a 20s crawl delay. The response carries `Last-Modified`, so `If-Modified-Since`
will do real work here.

**Shape.** An `<h3>` per event, each followed by `<table class="gf-table event-period">`. All 46 of
those tables share one header row, exactly:

```
Title | Period (start/end) | Server | Type | Comment
```

Cells look like this, and this is the best date material in the project after wiki.gg:

```
Amidst Wings of Gray | 2025-01-16 17:00 - 2025-02-06 02:59 (UTC) | EN | Character Event | …
```

Explicit UTC, exact precision on **both** boundaries, no timezone inference anywhere. Each period
cell also carries an ICS widget with `icsStart` / `icsEnd` in `YYYYMMDDTHHMMSS` — a second,
independently generated copy of the same instants, useful for cross-checking a parser rather than as
the primary read.

**Coverage.** 145 rows, of which 51 are `Server: EN`. A naive regex parsed **every** EN period cell —
zero unparsed, which is the count check `AGENTS.md` § Silent drops asks for. Latest EN rows:

| Event | Start | End |
|---|---|---|
| Dawnforger — Part 2 | 2026-07-16 13:00 | 2026-08-05 22:59 |
| Unto the Radiance | 2026-07-16 13:00 | 2026-08-05 22:59 |
| **Moonshroud Requiem** | **2026-08-06 13:00** | **2026-08-26 22:59** (live today) |

**Hazards, and what to do about them.**

- **CN and JP rows sit in the same tables as EN.** This is the `akwiki` CN-column problem verbatim:
  the Chinese schedule runs a year ahead and a CN date on a Global calendar is a confidently wrong
  date. The `Server` column decides — publish `EN`, skip everything else. Servers seen on the page:
  `CN`, `EN`, `JP`.
- **`Betas` is a section, not an event type.** The page's `<h2>`s are `Main Events`, `Minor Events`,
  `Betas`, `References`. Closed beta rows are dated and would parse cleanly into a calendar of things
  nobody can do. Fence on the heading.
- **Titles are localised per row.** The `Title` cell on a CN row is Chinese; on the EN row it is the
  English name. Because we only take EN rows this resolves itself, but a parser that took the section
  heading as the title would inherit the CN/EN slash pair (`Exotic Cadence/Amidst Wings of Gray`).
  Take the title from the EN row's own cell.
- **`canParse` should assert the header row** — `Title` + `Period (start/end)` + `Server` — so a
  template change fails the source rather than emptying the lane.

**Work:** new parser module `src/ingest/parsers/iopwiki.ts`, a `gfl2` `GameId`, a `GAMES` entry, one
`SOURCES` entry, a fixture and a test. `Type` maps onto our `EventType` reasonably —
`Character Event` → banner, `Combat Event` / `Special Event` / `Main Story Event` → event,
`Popularity Contest` → other.

---

## 2. Stella Sora — BUILT 2026-08-19, from the main page and not the banner list

**Source:** `https://stellasora.miraheze.org/` — a Miraheze wiki, so the same call as Blue Archive and
hololive Dreams: `/wiki/` is the surface `*` is allowed, `/w/` and `/*?action=` are disallowed. CC
BY-SA 4.0, no `Content-Signal`, no `Crawl-delay` for us. Miraheze is the one host family we have
proof answers the CI runner.

Three pages, and the difference between them is the whole finding:

- **`/wiki/Events`** — a list of event names with **no dates at all**. Useless on its own.
- **`/wiki/Banner_List`** — two clean tables, `Image | Name | Start | End`, with full wall clocks:
  `2026-08-18 03:00:00` → `2026-09-08 02:59:00`. 28 and 29 rows, current. **But the page states no
  timezone anywhere** — no `UTC`, no offset, nothing. This is the `bluearchive.wiki` hazard exactly
  (`AGENTS.md` § Blue Archive, third bullet): reading a bare wall clock as UTC invents the fact that
  matters, and rounding to a day does not save it because the start's day is half an event ID.
- **`/wiki/Main_Page`** — a `Current Banners` module that emits the same instants as real
  `<time datetime="2026-08-03T21:00-07:00">` elements. Zone stated, machine-readable, `exact`
  precision.

The two agree: `2026-08-03T21:00-07:00` is `2026-08-04T04:00Z`, and `Banner_List` prints exactly
`2026-08-04 04:00:00` for that banner. That is strong evidence the list is UTC — and it is still an
inference, not a statement, so the honest source is the **main page module**, at the cost of covering
only the four live banners instead of the full history.

**Caveats.** Banners only; the wiki dates no story events. Sourcing a wiki's main page is more fragile
than sourcing an article, so `canParse` should assert the `stellasora-home-current__banners` container
and the presence of `<time datetime>` children, and fail loudly if either goes. Note also that some
banner names link to red links (`/wiki/A_Breezy_Romance/2026-08-03?action=edit&redlink=1`) — a
`?action=` URL this wiki's robots.txt disallows, so the same rule `holodori.ts` follows applies:
refuse a href with a query and fall back to the page URL.

**Worth asking:** if the wiki's editors state the zone on `Banner_List`, that page becomes the better
source immediately — full coverage, no template dependency.

---

## 3. Nikke — BUILT 2026-08-19

> **Outcome: built.** The precondition this section set — read the wiki's `robots.txt` in a browser —
> was met on 2026-08-19, and it is the standard Fandom file: no `Disallow: /` for `*`,
> `/api.php?action=` explicitly allowed, and only `Special:`, `User:`, `User_talk:`, `Template:`,
> `Template_talk:`, `Help:` and `UserProfile:` refused. The AI crawlers it names (`GPTBot`, `CCBot`,
> `OAI-SearchBot`, `ImagesiftBot`) are not us. Recorded in `AGENTS.md` § Fandom.
>
> Three notes for whoever touches it next, all of them corrections or additions to what follows:
>
> - **The 403 is per-address and per-client — corrected 2026-08-19.** `api.php?action=parse` answers
>   our own User-Agent with a `200`, and on a served address so does `/robots.txt` when the runner's
>   own client asks: `curl` is challenged on that route and Bun's `fetch` is not. That does **not**
>   make it schedulable — the 17:46 UTC run on `ubuntu-latest` still reported `skipped_robots` for all
>   four Fandom sources with that same client. `AGENTS.md` § Fandom carries both measurements.
> - **The zone is in the column header, not the cell** — `Start(UTC+9)` / `End(UTC+9)`. That makes
>   the header load-bearing: a table that stops naming its zone is refused rather than read as UTC.
> - **Story-event starts carry no clock, only their ends do.** The start keeps the day the page
>   printed rather than being shifted nine hours into the previous one, which is the FGO rule applied
>   to the opposite gap. Pickup banners carry a clock on both sides and convert fully.
>
> The `resetOffsets` / `resetHourLocal` win this section predicted was real and shipped with the
> game: UTC+9 for every region, rolling at 05:00.

## 4. Chaos Zero Nightmare — BUILT 2026-08-19; the cheapest adapter available, and a ninth blind source

**Source:** `https://game8.co/games/Chaos-Zero-Nightmare/archives/559899` ("List of All Events")

Among the games still missing, **only Umamusume and CZN have a Game8 wiki hub at all** — probes of
`game8.co/games/{Goddess-of-Victory-Nikke, Nikke, Girls-Frontline-2-Exilium, Punishing-Gray-Raven,
Azur-Lane, Guardian-Tales, Stella-Sora, Aether-Gazer}` all returned 404. Those games exist on Game8
only as news article hubs, which are not schedules.

**The existing parser already reads it.** Run offline against the fetched bytes:

```
parser game8 canParse: true
events: 4
 - Following the Fox's Footsteps      2026-05-27 → 2026-06-17  (day/day)
 - Beach Cafe Festival                2026-07-29 → 2026-09-30  (day/day)
 - Chasing the Remanants of Light     2026-07-29 → 2026-09-08  (day/day)
 - Virtual Tactical Simulation Hilde  2026-07-29 → 2026-08-19  (day/day)
```

The page lists six current events; the two the parser skips (`Full-Scale Offensive Season 3`,
`Virtual Tactical Simulation - Yuki`) both print `Start Date: -`. No start means no event ID, so
skipping them is the rule working, not a silent drop. Page last updated 2026-08-11.

So this is a `SOURCES` entry, a `czn` `GameId`, a fixture and a test — no parser work at all.

**The cost is honest and should be stated in the commit:** it becomes the ninth game8 source, and
game8 returns `202` with a bot-management body to the Actions runner, so this lane will be built from
a checked-in fixture in CI from day one and will go stale within a patch cycle unless the user runs
`bun run refresh` themselves. `freshness()` will say so in the footer, which is what that disclosure
is for — but adding a game that can only ever be as fresh as someone's last manual run is a decision,
not a detail. It also worsens the per-host arithmetic in § Scraping conduct: nine game8 pages per
cycle to one host.

Alternatives checked and worse: `gamewith.net/chaoszeronightmare/71099` has the right table shape but
is stale (its "latest events" are April–May 2026); `czn.gg` is a WordPress site whose
`/category/current-events/` is a blog feed, not a schedule, and whose `robots.txt` disallows
`anthropic-ai` and `Claude-Web` by name (not us, but a signal about the site's posture).

---

## 5. Umamusume — built, and the estimate below was wrong

> **Outcome (2026-08-19): BUILT**, off the stable `List of All Banners` page as recommended. Two
> corrections to what follows, both worth having before the next Game8 page is assessed:
>
> - **"A few characters" was wrong.** Teaching `COL_TITLE` the word `Banner` and `COL_RANGE` the word
>   `Availability` gets you **zero events**. The page's schedule sits under `List of All Banners` →
>   `All Current Banners`, which the *section* vocabulary did not match either, and its back
>   catalogue sits under `Previous Banners`, which `previous events` does not match — so without
>   that exclusion the finished rows would have gone straight onto the calendar. Beyond that, the
>   current-banners table lays the Standard and Paid schedules side by side inside one `<table>`
>   under a spanning label row, and that row is *plausible* enough to resolve both columns at
>   indices no data row has. `readColumnTable` now decides the header by what it produces, trying
>   row 1 only when row 0 produced nothing.
> - **The blast radius was measurable, and it was zero.** The worry below — that widening a parser
>   eight sources share starts matching tables it currently ignores — is right in principle and was
>   settled by measurement rather than by regenerating `.expected.json` until the tests agreed: every
>   pinned fixture *and* every live snapshot was parsed before and after, and no existing source's
>   output changed by a single event. Do that diff on any future change to `game8.ts`; it costs one
>   script and it is the only thing that distinguishes a safe widening from a silent one.



`uma.moe` stays declined; nothing about the Turnstile gate has changed. Two other surfaces exist.

**gametora.com** (`/umamusume/events/story-events`) — cleared in `AGENTS.md` already. The page embeds
`__NEXT_DATA__` with a clean per-server dataset:

```json
{"id":1018,"url_name":"story-event-18","name_en":"Days Flying By","start_en":1787090400, …}
```

53 events, `start_en` epoch seconds, current through **2026-08-18** (today's event). Deterministic,
no HTML parsing at all. But there is **no end timestamp in the payload** — every event would land
`endsAt: null`, `endPrecision: "unknown"`. That is a correct value, not a wrong one, but a lane of
start-only events answers none of the questions this app exists for.

**game8.co/games/Umamusume-Pretty-Derby/archives/536311** ("List of All Banners") is a stable URL —
unlike the monthly `August 2026 Release Schedule` pages (`613161`), whose URL changes every month and
which a static `SOURCES` registry cannot follow. It carries:

```
Banner | Rating | Availability
Seeking the Pearl (Rocket☆Star) | ★★★★☆ | 8/12/2026 - 8/21/2026
```

Our `game8` parser returns **0 events** from it, and the reason is narrow: `COL_TITLE` is
`/^(.*\b)?events?$/i` so `Banner` misses, and `COL_RANGE` knows `availability period` but not bare
`Availability` or `Availability (UTC)`. Teaching it those two words is a few characters — but
`game8.ts` serves eight live sources, so widening its column vocabulary can start matching tables on
Genshin, HSR, ZZZ, WuWa, NTE, Nikki, P5X and Endfield that it currently ignores. If it is done, it is
its own commit, with every existing `.expected.json` regenerated **and re-verified against the live
pages**, not just regenerated to make the tests agree with the new behaviour.

Add the game8 CI blindness on top and this is a "yes, but not next" — worth doing after GFL2 and
Stella Sora, and worth doing as two commits (parser vocabulary, then the source).

---

## 6. Punishing: Gray Raven — BUILT 2026-09-12

**Source:** `https://karendar.com/` (Karendar, community PGR event calendar)

Previously declined on `grayravens.com` (a single date range in 626 KB of prose) and Fandom (abandoned).
`karendar.com` is a dedicated, active Punishing: Gray Raven event tracker for the Global server.

### Conduct and robots

- `robots.txt` has:
  ```
  User-agent: *
  Allow: /

  Disallow: /login
  Disallow: /this-week
  Disallow: /api/
  ```
- Target path is `/`, which is explicitly allowed. `/api/`, `/this-week`, and `/login` are not touched.
- No automated access prohibition or scraping restrictions in `/about` or `/privacy`.
- Serves server-rendered HTML with no client JavaScript required to read event data.

### Structure and dates

The page server-renders `<article>` elements grouped under section headers:
- `week` ("Ends this week"): ongoing events ending in the current week (moved out of `ongoing` rather than duplicated).
- `ongoing` ("On-going"): live ongoing events.
- `upcoming` ("Upcoming"): announced upcoming banners, events, and maintenance.
- `archive` ("Archive"): past concluded events; skipped.
- `tbc` ("TBC"): unannounced dates (both start and end marked "Unknown"); skipped because start is undated.
- `codes` ("Active codes"): in-game redemption codes; skipped.

Every event specifies an explicit minute-precision UTC instant (`Mon, 7 Sept 2026, 07:00 UTC`).
Indefinite or permanent events (`Permanent` or `Unknown` ends) map cleanly to `endsAt: null` with `endPrecision: "unknown"`.
Yields 57 events on initial ingestion with zero conflicts.

---

## 7. Guardian Tales — decline

`guardian-tales.fandom.com/wiki/Events` fetches and parses fine. It contains **no 2026 date at all** —
the newest dated entry across `Events` and `Guardian_Tales/Version_history` is 2025, and the wiki's
own front page advertises 8 active users. This is the `bluearchive.fandom.com` failure in
`AGENTS.md` § Scraping conduct: a source that parses cleanly to nothing live, which would put an
empty lane on the calendar and report a broken source forever.

The official site (`guardiantales.com`) serves no `robots.txt` (404, so no restriction) but is a
Next.js SPA carrying `<meta name="robots" content="noindex">` with no schedule surface in the HTML.

---

## 8. Azur Lane — still no source

The two Fandom wikis the community points at as alternatives to the declined `azurlane.koumakan.jp`
are both dead:

- **`blhx.fandom.com`** ("the authoritative database on Azur Lane's EN server"). `robots.txt` served
  `200` and allows `/api.php?action=`, so conduct is clear — but `Event_Calendar` and
  `Event_Information` both stop in **2021**. The newest event on the calendar is "Ying Swei's Spring
  Travels, Feb 04 2021".
- **`azurlane-archive.fandom.com/wiki/Events`** has `Current Events` / `Upcoming Events` /
  `Previous Events` headings with nothing under any of them.

The live schedule is on koumakan, which said `ai-input=no`. Nothing found here changes that verdict —
worth a row in `AGENTS.md` recording that the Fandom alternatives were checked and are archives, so
the next person does not check them again.

---

## 9. Aether Gazer — do not build; the game is ending

Game8, published 2026-07-09, reporting the developer's own Bilibili statement:

> Aether Gazer developer YongShi shared an official statement on Bilibili confirming that the game
> will receive no further content updates once Version 5.2 rolls out on July 23, 2026.

with a dated wind-down: refunds for unused Transfer Flowers 6 Aug – 6 Sep 2026, a final "With You"
update 17 Sep 2026, and **store listings and download access removed 17 Oct 2026**. Global keeps
updating only until it catches up with CN.

The wiki matches. `aethergazer.miraheze.org/wiki/Event_Guide_List` is an image gallery of guide links
with **no dates on it at all** — the unsupportable image-grid shape — the site was last edited 12 July
2026, and its main page carries a note from the owner about the wiki's uncertain future.

A lane that will be empty by winter, built on a wiki that does not publish dates. Skip it, and record
why so the request does not come back.

---

## 10. Silver Palace — BUILT 2026-12-14 (global launch day)

**Sources:**
- Events: `https://game8.co/games/Silver-Palace/archives/649867` ("All Events and Schedule")
- Banners: `https://game8.co/games/Silver-Palace/archives/648087` ("List of Banners")
- Redeem codes: `https://game8.co/games/Silver-Palace/archives/642430` ("Silver Palace Redeem Codes")

Silver Palace launched worldwide on 14 December 2026 (Elementa Games / Silver Studio). All three
Game8 pages went live on launch day and answer our `User-Agent` with HTTP `200` under a permissive
`robots.txt`.

- **Events (`649867`).** Uses two-column `Events | Details` tables under `All Ongoing Events`, `All
  Permanent Events` (fenced out by `EXCLUDED_SECTIONS`), and `All Upcoming Events`, with unclosed
  `<tr>` tags between data rows (`html.ts` now terminates unclosed `<tr>` rows at the next `<tr>` or
  section/table close). Inside `Details`, dates sit after `Availability:` or `Date Start:`, and four
  upcoming unlock rows state `Event Type: Permanent Gameplay` with no end date — `readDetailsTable`
  skips `Permanent Gameplay` / `Permanent Events` rows so permanent modes do not linger indefinitely
  with `endsAt: null`, yielding 4 ongoing and 8 upcoming limited/story events at day precision.
- **Banners (`648087`).** Uses the same `Banner | Details` shape under `All Current Banners` and
  `All Upcoming Banners`. Current limited banners print `Dec. 14, 2026 - Jan. 04, 2027, 11:59 AM
  (Server Time)` (published at day precision because `(Server Time)` states no single UTC offset);
  one-time and standard banners print `Availability: Permanent` and drop out naturally, yielding 2
  current and 3 upcoming limited banners (`type: "banner"`) with featured characters/motives in
  `summary`.
- **Redeem codes (`642430`).** Six active launch codes under `All Active Redeem Codes`, where
  `Rewards and Availability` cells append `<hr>` + a date range (`December 14 - 21, 2026 UTC+8` or
  `December 14, 2026 - TBD`). `codes/game8.ts` splits that trailing `<hr>` availability segment out
  of `reward` and records `expiresOn` when an end date is stated. Official web redemption is linked
  at `https://silverpalace.elementagames.com/special/gift`.

---

## 11. Infinity Nikki — BUILT 2026-08-19, at day precision, replacing a stale source

> **Outcome: option (b), chosen by the repository owner.** The lane now reads
> `infinity-nikki.fandom.com` and the Game8 entry has been removed from `SOURCES` — a source whose
> every row is wrong is not a second opinion. Seven current 2026 events replace five year-old ones
> that had `endsAt: null` and rendered as live indefinitely. The Game8 fixture stays in
> `fixtures/nikki/` as the only regression test for that parser's labelled `Start: … End: Permanent`
> shape, driven through the parser directly now that no adapter routes it.
>
> The clock is read and discarded; the printed date is published at day precision. That invents
> nothing and treats these cells exactly as every Game8 date already is. **The Blue Archive rule in
> `AGENTS.md` has been narrowed to match**, because as written it forbade this: it now governs a
> clock whose *server* is unknown — which is what those Blue Archive tables actually were, three of
> five not saying which server they described — rather than any clock without a stated zone. What
> remains forbidden is converting an unzoned clock by picking an offset, since the offset moves the
> day and the start's day is half an event ID.

This game already had an adapter, which is why it was not assessed on 2026-08-18. It should have
been. `game8.co/games/Infinity-Nikki/archives/487445` fetched, parsed, and passed every test — and
the page itself said `Last updated on: August 31, 2025`, with **zero** occurrences of the string
`2026`. That is the lesson worth keeping from this section: **a stale page is not a broken one**, so
nothing in the pipeline flags it. Check when a page was last updated, not only whether it parses.

**The replacement.** `infinitynikki.fandom.com` 301s to `infinity-nikki.fandom.com`, whose
`robots.txt` was read in a browser and is the standard Fandom file — same permission as Nikke (§ 3).
The wiki is maintained: pages edited as recently as 2026-08-17, and its `Event` page mentions 2026
seven hundred and thirty-one times.

```
Current Events / Upcoming Events / Permanent Events / Past Events   (h2 headings)
<table class="article-table">  Event | Duration | Description | Type
   Deep Breakthrough    July 20, 2026 04:00 – August 10, 2026 03:49   ...   Double Rewards
```

**The missing fact was the timezone.** The Duration column names no zone. What the page *does* say,
elsewhere and in prose: version launches dated `(UTC-7)`; `Rewards reset daily at 04:00 (Server
Time)`; and durations running `04:00 → 03:59`, which only lands on a reset boundary if the column is
server-local. Strong circumstantial evidence for UTC-7, and still circumstantial — which is why the
clock is dropped rather than converted.

Two shapes the parser handles, both of which would otherwise lose or corrupt a row:

- **Titles come from a link's `title` attribute**, so they need entity-decoding by hand — an
  attribute never passes through `text()`, and `Alison&#39;s Travel Shop` would otherwise become the
  slug `alison-39-s-travel-shop`, which is a localStorage key. The ingest sanitiser catches exactly
  this, and a parser that needs repairing on its own fixture has a bug.
- **Recurring events live on dated subpages**, so a title arrives as `Deep Breakthrough/2026-07-20`
  or, behind a red link, as the file name `Alison's Travel Shop 2026-08-06.png`. That date names the
  run rather than the event and is stripped; the start date already keys the runs apart.

Asking the wiki's editors to state the zone on the Duration column would upgrade this source to
exact instants, and remains the cheapest improvement available to it.

**Update, 2026-09-03: this page goes empty between versions, and the source was reading that as a
redesign.** With 2.7's events ended and 2.8 not yet listed, the wiki replaced both the `Current
Events` and `Upcoming Events` tables with `There are no Events in this category`, leaving everything
else — including twenty `Past Events` tables of identical shape — untouched. `canParse` identified
the page by finding a *populated* table, so it threw `the source has likely been redesigned` at a
page nobody had touched; four cycles of that reached the `broken` tier and the calendar went on
holding a snapshot whose every row had expired on 27 August.

The fix was in the pipeline, not in this assessment: `canParse` now identifies the page by its
section headings, and `statesNoEvents` lets a parser report the page's own declaration of emptiness
so the runner stores it as an answer instead of a failure (`docs/INGESTION.md` § The parser interface
and § Stage 1). **So an empty Infinity Nikki lane is now the expected state between patches, not a
symptom** — the thing to check before suspecting this source is whether the wiki is listing anything
at all. It refills on its own when the next version is posted. The verdict on the source is
unchanged and it stays built.

## 12. Thirteen Game8 hubs, swept on 2026-08-19 — two are worth building, eleven are not

Not a P1 game between them: this section answers a direct request to check a list of Game8 game
hubs for a schedule page we could add. All thirteen hubs exist and returned `200` (unlike the
2026-08-18 probe, where eight of the games looked at had no Game8 hub at all), so the question was
never whether the wiki exists — it was whether the wiki is *alive* and whether its schedule is in a
table.

**Two things about the method, both of which cost time here.**

- **A hub's navigation is not an index of its pages.** Reading only the links on
  `game8.co/games/<Name>` found no schedule page for Pokémon UNITE, Pokémon Champions, Gundam UC
  Engage or Black Beacon. All four have one. They were found by web search instead, and one of them
  — UNITE's — is among the freshest pages in this sweep. Do not conclude "no such page" from the hub
  alone.
- **`Last updated on:` is the cheapest check there is**, and it separated the two live candidates
  from the ones still publishing last year's schedule in a single grep. It is the check that was missing when Infinity Nikki went
  a year stale behind a source that parsed perfectly (§ 11). Run it before parsing anything.

| Game | Best page found | Last updated | `game8` parser today | Verdict |
|---|---|---|---|---|
| **MementoMori** | `/MementoMori/archives/436644` | **2026-08-13** | **7 events from 7 rows** | **Build.** Zero parser work — the cheapest adapter since Chaos Zero Nightmare |
| **Fire Emblem Heroes** | `/fire-emblem-heroes/archives/272468` | **2026-08-18** | 0 (shape unsupported) | **Build second.** Best data in the sweep, but a new column shape and one rule collision — see below |
| Pokémon UNITE | `/Pokemon-UNITE/archives/337574` | 2026-08-16 | `canParse` **false** | Decline — fresh page, two dated rows, and a template the parser refuses by design |
| Gundam UC Engage | `/gundam-uce/archives/521684` | 2026-07-13 | 0 | Decline — ends without starts |
| Pokémon Champions | `/Pokemon-Champions/archives/596103` | 2026-04-22 | 0 | Decline — a tournament calendar, four months stale |
| Mongil: Star Dive | `/Mongil-Star-Dive/archives/595311` | 2026-05-27 | 0 | Decline — image grid, and the wiki stopped in June |
| Destiny: Rising | `/Destiny-Rising/archives/546191` | 2025-10-09 | 5 events, newest ended 2025-11-06 | Decline — parses cleanly to nothing live |
| Black Beacon | `/Black-Beacon/archives/515801` | 2025-05-14 | 1 event, from May 2025 | Decline — the Infinity Nikki failure mode |
| Tower of Fantasy | `/Tower-of-Fantasy/archives/384442` | 2022-11-01 | 0 | Decline — both pages are four years old |
| Epic Seven | — | 2022-01 | — | Decline — hub's newest content is January 2022 |
| Diablo Immortal | — | 2022-09 | — | Decline — abandoned, and zone events are a daily rotation, not a calendar |
| Brawl Stars | — | 2021-11 | — | Decline — abandoned five years ago |
| Fire Emblem Shadows | — | — | — | Decline — the whole wiki is fourteen pages and none is a schedule |
| Chaos Zero Nightmare | — | — | — | Already built, 2026-08-19 — see § 4 |

**One cost applies to both builds and should be in the commit message, not discovered later.** Both
candidates are game8.co, which does not answer the Actions runner (`AGENTS.md` § Scraping conduct).
Nine of the twenty-one sources are game8 pages today, now that Infinity Nikki has moved to Fandom
(§ 11); these would make ten and eleven. Each is a lane fixture-backed in CI from day one and only
ever as fresh as someone's last manual `bun run refresh`, and one more request to a single host every
cycle — the per-host arithmetic § Scraping conduct already calls uncomfortable.

### 12a. MementoMori — the whole adapter is a `SOURCES` entry

**Source:** `https://game8.co/games/MementoMori/archives/436644` ("List of All Current Events"),
last updated 13 August 2026.

The existing parser reads it as-is. Run offline against the fetched bytes:

```
parser game8 canParse: true
events: 7
 - NijiSanji x MementoMori Special Collaboration        2026-07-28 → 2026-08-24
 - NijiSanji x MementoMori Special Title Screen         2026-07-28 → 2026-08-24
 - NijiSanji x MementoMori: Invocation of the Lucky Draw 2026-07-28 → 2026-08-24
 - NijiSanji x MementoMori In-Game MV                   2026-07-28 → 2026-08-24
 - NijiSanji x MementoMori X Repost Campaign            2026-07-28 → 2026-08-10
 - Invite a Friend Campaign                             2026-07-28 → 2026-08-24
 - Twilight Florence Celebration Missons Event          2026-08-13 → (unknown)
```

Seven events out of a seven-row table under `List of Current Limited-Time Events`, headed
`Current Events | Duration` — the count check `AGENTS.md` § Silent drops asks for, with nothing
dropped. Six are live today. The seventh states `Part 1 Start Date: August 13, 2026 Part 2 Start
Date: August 31, 2026` and no end, so it lands `endsAt: null`, which is the correct reading of a cell
that names two starts and no finish. `List of Upcoming Events` currently holds one sentence saying
there are none, and `List of Past Events` is fenced off by its heading.

**Two latent hazards, and they are about this page more than most.**

- **`Recurring Events Schedule` is an *included* section here.** It is an `<h3>` and it matches
  `/recurring events/i` in `INCLUDED_SECTIONS`. Its table is `Event List | Latest Dates` and its rows
  are months stale — `Guild Missions … April 27, 2026 4:00 - May 17, 2026 3:59 (UTC+1)`. Nothing
  fences it off; the only thing keeping those rows off the calendar is that `COL_TITLE` does not
  know the words `Event List` and `COL_RANGE` does not know `Latest Dates`. That is column
  vocabulary standing in for a section rule, which is exactly the arrangement the Umamusume commit
  warned about.
- **The gacha page's back catalogue is not excluded by anything.** `archives/436056` heads its
  168-row history `List of Previous Invocation (Gacha) Banners`, and `EXCLUDED_SECTIONS` matches
  `previous banners` — which that string does not contain. So **do not** add the gacha page as a
  second source, and treat any future widening of `game8.ts`'s vocabulary as dangerous for this game
  specifically. Its current banners are unusable anyway: the dates sit inside an
  `Info and Duration` prose cell (`Rarity Banner Duration: August …`), not a column.

**No `resetOffsets`.** The current-events table names no timezone, which is honest day precision and
what `clockFor` exists to resolve. The rest of the page is worse than silent — it is *inconsistent*:
recurring rows carry `(UTC+1)`, others carry `(UTC-7)`, on the same page. Nothing there evidences one
clock for the game, so this is the Blue Archive call — no offset, and say why in `games.ts`.

**Work:** a `mmori` `GameId`, a `GAMES` entry, one `SOURCES` entry, a fixture and a test. No parser
change. `canParse` already asserts the Game8 structural markers; the test should additionally pin
the `Current Events | Duration` header, so a redesign fails the source rather than emptying the lane.

### 12b. Fire Emblem Heroes — the best data here, and it costs a ninth Game8 shape

**Source:** `https://game8.co/games/fire-emblem-heroes/archives/272468` ("FEH Calendar & Banner
Schedule"), **last updated 18 August 2026** — yesterday, and the freshest page found anywhere in this
sweep. A nine-year-old article ID that has been maintained the whole time, which is the stable-URL
property Umamusume's monthly pages lack (§ 5).

Three tables under `List of Current and Upcoming Events`, all one shape:

```
Event Name                        | Availability   | End
Binding Worlds                    | 08/12/2026     | 08/21/2026
Hall of Forms (Revival)           | 08/14/2026     | 08/20/2026
CYL 10: Grand Festival            | 08/17/2026     | 09/18/2026
A Blissful Soak                   | 08/07/2026     | 09/06/2026
Weekly Revival                    | Weekly         |
Free Summon                       | Date of Installation |
```

Eight datable rows today (two events, six summons), plus four rows reading `Daily`, `Weekly`,
`Monthly` or `Date of Installation`, which are genuinely undatable and skipped — the rule working,
not a silent drop. Both boundaries carry a year. No timezone anywhere on the page, so day precision
on both sides, resolved on the reader's server by `clockFor`; no `resetOffsets` claim to make.

**The parser returns zero, and the reason is a shape, not two header words.**

- `COL_TITLE` is `/^(.*\b)?(events?|banners?)$/i`, so `Event Name` misses.
- There is no range column at all. `Availability` holds a *start*, and the end is its own column.
  `readStartEndTable` looks like the answer and is not: it wants headers matching `^start$` and
  `^end$` and reads the rowspan shape where each event spans two rows, one boundary each. This is
  one row per event with two date columns — a ninth Game8 shape, and the one shape that is trivial
  everywhere else.
- `dates.ts` has no reader for a single `MM/DD/YYYY` boundary. `parseShortSlashRange` wants both
  halves in one cell; `parseMonthDayYear` wants `August 12, 2026`. One small function, and it should
  refuse a two-digit year rather than guess a century.

**One row breaks a rule this repository holds on purpose, and it is not a parse error.**

```
Summer Celebration: Guaranteed 4★SHSR | 08/02/2026 | 03/01/2027
```

That is 211 days. `AGENTS.md` § Domain rules says any event over 180 days is a parse error, and
`test/adapters/game8.test.ts` asserts it across every fixture — a rule that exists because a span
that long is normally a misread year. Here it is real: FEH runs a seven-month new-player banner. So
building this source means choosing, **before the fixture is written, because the fixture is the
test**: drop rows over 180 days at the adapter and lose a real banner while the guard keeps its
meaning, or carve a stated exception and weaken the guard for the eight sources that share it. The
first is the safer default and the second needs an argument.

**And the widening is the Umamusume question again.** `COL_TITLE` is shared by every live game8
source. Teaching it `Event Name` may start matching tables on pages it currently ignores, so parse
every pinned fixture *and* every live snapshot before and after and diff the output. That measurement
is what distinguished a safe widening from a silent one last time, and it costs one script.

### 12c. The eleven declines, grouped by how they fail

**Abandoned wikis** — the Infinity Nikki failure mode (§ 11), where a source parses perfectly and
publishes last year. Each of these would put a lane on the calendar that is history or empty:

| Game | Evidence |
|---|---|
| Black Beacon | Three pages checked — `500805` News & Events (15 May 2025), `515801` Events Schedule and Calendar (14 May 2025), `500801` banners (5 May 2025). The events page parses **one** event, 5–29 May 2025 |
| Destiny: Rising | `546191` (9 Oct 2025) parses five events whose newest ended 6 November 2025; `546176` banners (14 Oct 2025) parses none. The hub's newest article is dated November 2025. `bluearchive.fandom.com` verbatim |
| Mongil: Star Dive | `595311` (27 May 2026) is the image-grid shape — an `<h3>` per event and no date in any table. `592077` banners (6 May 2026) hides `Availability: Apr. 29 - May 26, 2026` inside a `Details` cell, and every banner listed as current ended three months ago |
| Tower of Fantasy | Both pages last updated 1 November 2022. A search summary also reports Game8 saying it stopped covering the game at Update 2.0 — second-hand, and the two `Last updated on:` stamps are the first-hand evidence |
| Epic Seven | Hub's newest content is January 2022. A search summary reports a Game8 notice ending coverage; not read on a page fetched here, and not needed — the stamps say it |
| Brawl Stars | Newest content October–November 2021 |
| Diablo Immortal | Newest content September 2022. Its "events" are zone rotations on a time of day — `Ancient Arena … Tuesday, Thursday, Saturday and Sunday at 9:30 PM server time` — which is a daily chore, not a dated event |

**Alive, but the schedule is not in a datable table:**

- **Gundam UC Engage** is the frustrating one. The wiki is *very* active — a weekly
  `<Month> <Day> Update Details and Summary` article, newest dated 18 August 2026. But the calendar
  page `521684` was last updated 13 July 2026 and prints **ends without starts**:
  `2.5th Anniv. Login Bonus Until October 28, 2026`, two events per cell, no header row. No start
  means no event ID, so the whole page yields nothing by the rule rather than by accident. The banner
  page `443747` (28 May 2026) does the same — `Period: Until June 3, 2026`. The dates that *are*
  current live in the weekly update articles, whose URL changes every week, which a static `SOURCES`
  registry cannot follow — the Umamusume monthly-page problem, one cadence faster.
- **Pokémon Champions** (`596103`, 22 April 2026) lists two in-game events, one of them
  `April 8, 2026 - TBD`, and otherwise schedules online competitions and regional championships. A
  tournament calendar for a competitive title, not a gacha schedule.
- **Fire Emblem Shadows** has fourteen article links in its entire hub — `Disciples` and
  `Season Passes` are the only two structured pages. There is nothing to parse yet. Worth one look
  again if the game gets a content cadence.

**And one that is fresh, and still no**: **Pokémon UNITE** (`337574`, 16 August 2026). Two findings
worth keeping:

- **`game8.canParse` returns `false` on it** — the page carries 25 `a-table` matches and **zero**
  `a-header--3`. That is the structural check doing precisely its job: a Game8 page in a different
  template refuses the source rather than silently returning nothing. Pointing a `SOURCES` entry at
  it would fail the run, which is the correct outcome and the reason not to.
- The data is thin regardless. `Current Seasons` fuses the name and the range into one cell —
  `Ranked Season 38 8/1/2026 - 9/1/2026` — under a header reading `Event Name / Duration | Rewards`,
  and only two rows are dated at all; everything else is recurring or permanent. The back catalogue
  under `List of Past Events` is the rowspan Start/End shape and is correctly fenced by its heading.

## 13. Honkai Impact 3rd — assessed 2026-08-19 on request; decline

**Source:** `https://marisaimpact.com/calendar89` — Marisa Impact, a fan site for HI3, whose
`Supply and Boss Timeline` is the only calendar this game has been offered here. Not a P1 game: this
section answers a direct request to add that URL, and HI3 has no `GameId` today.

**Conduct is clear, and it is the only part of this that is.** `robots.txt` answers our own
`User-Agent` with a `200`, and its 1248 bytes are **entirely comments** — Cloudflare's
content-signals preamble with no `User-agent` line, no `Disallow` and no `Content-Signal` at all. By
clause (c) of the text it ships with, a use with no signal is "neither granted nor restricted", so
nothing here refuses us the way `koumakan`'s `ai-input=no` does. There is no `Crawl-delay`. The site
is Cloudflare-fronted but serves us the page itself with a plain `200`, so this is not the Fandom
challenge or the `uma.moe` gate either. The page is server-rendered SvelteKit and the whole schedule
is in the HTML; the route's `__data.json` carries an `ogImage` and nothing else, so the rendered page
is the only surface and there is no API to prefer.

**Four things kill it, and the first two on their own are enough.**

- **The dates are estimates, and the page says so twice.** Under the title: *"Based on CN server.
  Schedule might be different for Regional servers."* And the first column of both grids is headed
  *"Estimated date for Regional Servers"*. This is the `akwiki` CN-column hazard with nothing to fall
  back to — there is no Global row to publish and a CN row to skip, there is one CN schedule with an
  estimate drawn over it. Putting that behind a countdown is the confidently wrong date this product
  exists to prevent, and it would be wrong on the honest side of the page's own disclaimer.
- **No year appears anywhere.** Weeks read `Jun 25 - July 3`, `Aug 14 - 20`; stripping the tags from
  either version's page and grepping for `20\d\d` returns nothing at all. `dates.ts` infers a missing
  year for no source and must not start here, and the start's day is half of every event ID this game
  would ever have.
- **The unit is a week column, not an event boundary.** A bar spans whole weeks, so its end is the
  end of a bucket rather than a date anyone published. That is *not* the day-precision reading Game8
  and Infinity Nikki get: there we publish the date the page printed, and here the page printed a
  week.
- **The URL is per-version and there is no stable route to the current one.** `/calendar89` is
  version 8.9, `Jun 25 - Aug 20` — it expires the day after this was written. Version 9.0 is at
  `/calendar90` and runs `Aug 20 - Oct 22`. The version picker is client-side, the nav links only
  *earlier* versions (`/calendar88`, `/calendar89`), and the page's own `og:url` and canonical
  (`/valk/calendar89`) is a scheme that already 404s at `/valk/calendar90`. A `SOURCES` entry pinned
  to `calendar89` would be publishing history inside a day — § 11's failure mode on a six-week clock —
  and nothing on the site names the live version at a fixed address.

**The markup is fine, which is worth recording so nobody re-derives it.** Each row is a
`<div class="relative grid grid-cols-N">`; cell 1 is the row label (`BATTLESUIT SUPPLY A`, `EVENT 3`)
and every bar carries `col-span-N`, with bare `<div class="col-span-N"></div>` spacers standing in for
an offset start. So a bar's start week is `1 + Σ` the spans before it and its length is its own span,
and the week columns are in the header row. A parser would be positional rather than textual and is
perfectly writable. The blocker is what the numbers mean, not how to read them.

**What would change this:** the site stating a year, and stating a real regional schedule rather than
an estimate over the CN one — plus a stable URL for the current version, or an index page naming it.
Any two of the three still leaves the other. No alternative HI3 source was looked for in this pass, so
the game is unsourced rather than declined outright.

**Superseded 2026-08-27.** The alternative this section did not look for exists — `arustats.com`,
§ 14 below — and it answers three of the four objections above. `marisaimpact.com` itself stays
declined on all four; nothing here has been re-tested and this verdict is not the live one for the
game.

## 14. Honkai Impact 3rd — BUILT 2026-08-27, on estimated week buckets, by decision

**Source:** `https://www.arustats.com/en-us/hi3/timeline` — AruStats' per-version timeline. Assessed
on request as an alternative to the `marisaimpact.com` page § 13 declined, and built with one of
§ 13's four objections still standing.

**Conduct is clean, and better than most things here.** `robots.txt` is `User-agent: *` / `Allow: /`
with `/hi3/*` and `/en-us/*` named explicitly, no `Disallow` anywhere, no `Content-Signal` header and
none of the named AI-crawler blocks; `Crawl-delay: 1`, far below our 6h floor. Verified through the
real `RobotsCache` and the runner's own User-Agent rather than `curl` — `robots.txt ok`,
`crawlDelayMs: 1000` — per AGENTS.md § Fandom on why the instrument matters. The page carries its own
"not affiliated with miHoYo" attribution line, and the host advertises a sitemap.

**Three of § 13's four objections are answered:**

| § 13 objection | Here |
|---|---|
| Dates are CN estimates redrawn for regions | The grid is headed `GLB/SEA` — our readers' server, not a CN schedule with an estimate over it |
| No year appears anywhere | `scheduleDates` states full dates with years — `2026-8-20`, `2026-10-22` |
| The URL is per-version with no stable route | **`/en-us/hi3/timeline` answers `307` to the live version.** The site names its own current version server-side; the runner follows it and no URL ever needs editing |
| The unit is a week column, not an event boundary | **Still true.** Unchanged, and it is the whole cost below |

**The objection that stands.** No event on the page states a date. Events are bars carrying
`startWeek` / `endWeek` *integers* into a nine-column week grid, and the header over that grid reads
`ESTIMATED WEEK`. So every boundary this source publishes is the edge of a bucket the site estimated.
That is weaker than the day-precision reading Game8 and Infinity Nikki get — there the page printed a
date per event and we declined only to invent a time of day for it — and § 13 declined
`marisaimpact.com` on exactly this ground.

**It was built anyway, and that is a decision rather than an oversight** (repository owner,
2026-08-27, with the cost stated before the adapter was written). The reasoning: Honkai Impact 3rd
had no source at all, this page is otherwise healthy and current, and a lane of approximate
six-week windows was judged better than no lane. Be exact about what that buys and what it costs:

- **What is honest about it.** The week grid's *outer* boundaries are real and independently
  checkable: v8.9 reads `2026-6-25` → `2026-8-20` and v9.0 picks up at `2026-8-20` → `2026-10-22`,
  which are the version's actual maintenance dates and chain exactly. Sixteen bars on the page yield
  sixteen events, so nothing is silently dropped.
- **What is not.** Where a banner swaps *inside* a version is the estimated part, and those are most
  of the boundaries. `startsAt` is also half of every event ID, so a week grid the site revises moves
  IDs and orphans completion marks — a hazard no wiki source here carries.
- **How the fact is carried.** `ESTIMATE_CONFIDENCE` (0.4) on every event, against the 0.85–0.95 a
  date-stating source earns. `mergeEvents` prefers the higher number, so a real HI3 source outranks
  this one the moment one is added, with no cleanup step to forget.
- **The gap left open.** `confidence` is read nowhere in `src/client/`, so nothing on screen tells a
  reader this lane is estimated while every other lane is announced. Closing that needs a schema
  field or a client change — a design question, not adapter work — and it is the obvious next step
  if this source stays.

**What would retire it:** any HI3 source that states a date per event. That is a strictly lower bar
than § 13's list, and this source outranks nothing — it is the floor, not the ceiling.

**The markup, so nobody re-derives it.** The site is Next.js and server-renders the whole schedule
into `__NEXT_DATA__` (`props.pageProps.timeline`), so `parsers/arustats.ts` reads JSON and ignores the
rendered grid entirely — the bars carry their geometry in Tailwind `col-span-N` classes and their
offsets in bare spacer `<div>`s, which a DOM reader would have to count positionally. `endWeek` is
exclusive and runs one past the grid to mean "to the end of the version". `scheduleBosses` is the
only exactly-dated material on the page (Abyss and Memorial Arena openings, three a week) and is
deliberately unread: a recurring rotation with no end is not a deadline, and `endsAt: null` on each
would render them live-with-unknown-end forever.

**As of 2026-08-27 the blocker above is addressable.** `src/shared/recurrence.ts`
gives an event a repeat rule, and a rule supplies the boundary the rotation was
missing: an occurrence with no stated end runs until the next one opens, so
`endsAt: null` no longer means live-with-unknown-end forever. Reading
`scheduleBosses` is now a parser change rather than a design question, and it is
Phase B's first target in
`docs/superpowers/specs/2026-08-27-recurring-events-design.md`. Nothing has been
changed on the ingest side yet — `GachaEvent` does not carry a rule, and this
note is what stops the next person re-deriving the reason it does not.

## 15. Genshin Impact (Fandom) — BUILT 2026-09-12, adding a second source for a blind lane

**Source:** `https://genshin-impact.fandom.com/api.php?action=parse&page=Event&prop=text&formatversion=2&format=json` (page at `https://genshin-impact.fandom.com/wiki/Event`).

**Conduct:** Standard Fandom `robots.txt` (`Allow: /api.php?action=`, no `Disallow: /` for `*`, no `Content-Signal`). Read with the runner's client; CI can fetch it.

**Why built:** Genshin's Game8 page has never been fetchable from CI (CloudFront returns a `202` on all runners), so until now Genshin was fixture-backed in CI and could only age. Fandom provides a second, active source that scheduled refreshes can update.

**The template:** Fifth Fandom template. `Current Events` and `Upcoming Events` wikitables under `h3` headings with columns `Event | Duration | Type(s)`.
- **Title extraction:** Display text of the caption link beneath the banner image is taken. Link `title` (parent subpage) and `img alt` (uploaded image file name) are rejected to prevent corrupting event titles and IDs.
- **Run-date suffixes:** Recurring event run dates (`2026-09-14`) in subpage names are stripped so dates aren't duplicated.
- **Currency:** `latestBoundaryMs` is checked for day-precision boundaries so events aren't retired before all server regions roll.
- **Priority & IDs:** Game8 is assigned `priority: 10` while Fandom is default/0. Two live events differ slightly in naming (`To Temper Thyself and Journey Far` vs `… Cycle 5`, and `Stygian Onslaught` vs `…: Battle of the Starburst`). Game8's higher priority breaks near-match ties in `merge.ts`, ensuring existing localStorage event IDs survive and reader completion marks remain intact. Fandom contributes 10 net-new events Game8 missed, 0 date conflicts occur, and overlapping events gain corroboration bonuses. (Recorded as 11 until 2026-10-14: one was Game8's `Battle Pass - Frostfarer` beside Fandom's `Frostfarer`, the same event under two IDs. Game8's parser now drops that label. The anniversary selectors, which share no word across the two sources, pair because Game8's blurbs name the Fandom events; AGENTS.md § Fandom has the rest.)
- **336-day event:** Genshin's anniversary 5-star selection runs 336 days (`2025-10-22` → `2026-09-23`), prompting the test duration ceiling to be raised from 180 to 365 days across the test suite and ingestion specs.

## 16. hololive Dreams — the wiki lapsed (2026-10-14); nothing else can be fetched

> **Outcome: kept, and recorded as lapsed.** `holodori.wiki` answers every cycle and the parser
> still reads it, but its editors stopped adding events after 19 Sep 2026. No replacement passes
> § Method. The source stays registered with `lapsed` set (`src/ingest/adapters/index.ts`), so the
> refresh reports it as a warning rather than failing every run, and it recovers by itself if the
> editors return. Readers still see the lane's age in the staleness footer, which is the honest
> signal here.

**How it showed up.** The footer said *"hololive Dreams (21d 7h ago)"*, and refresh run 317
(2026-10-13) logged `rejected — kept previous snapshot; new body yielded 0 events (had 1)` then
`broken` after 21 failing cycles with `last status 200`. So the source was answering, not blocked.

**What the page shows.** One request on 2026-10-14 (our User-Agent, about 7h after the last CI
fetch; kept as `fixtures/holodori/holodoriwiki-events-2026-10-14.html`):

- **Same template.** `canParse` passes and the two-heading layout is unchanged. The parser is
  reading the page correctly.
- **Nothing current.** `Current Events` holds only `Beginner Mission`, which has no start date and
  is skipped by design (AGENTS.md § hololive Dreams). The newest row anywhere is
  `A Dreamy Summer Escape`, 09/19–09/25 JST, under `Past Events`.
- **The game did not pause; the page did.** Rows had been added every week or two from 7 Aug to
  19 Sep. The game's X account then ran a score challenge from 7 to 13 Oct and announced a
  "Neon Sunshine Festival". Neither is on the page.

**Candidates assessed:**

| Candidate | Finding | Verdict |
|---|---|---|
| NamuWiki `hololive Dreams/이벤트` | Lists the 7–13 Oct event with times. `robots.txt` allows `/w/` for `*`, but the page answers our client `403` with `cf-mitigated: challenge` (Cloudflare's JavaScript check) | **Decline.** That is an access control; § Method and AGENTS.md § Scraping conduct rule out working around it |
| `www.hololive-dreams.com/news` (official) | No `robots.txt` (404), so nothing is disallowed. But the news list has four posts in all: launch, system requirements, and two on 29 Sep (Ver.1.2.0, the Soda Pop Lagoon area). The site posts no events | **Decline** — no event data |
| Game8 | No hololive Dreams events page found, only a launch news article | **Decline** — nothing to read |
| X (`@holo_dreams_en`), press releases | X has no fetchable surface for us. Press releases (CyberAgent, syndicated) are prose about single events, not a schedule | **Decline** |

**Worth doing instead.** `holodori.wiki` is a CC BY-SA wiki, so adding the missing events there
fixes it for every reader of that wiki, and refresh picks them up with no code change. When the
page lists events again, the refresh warns that the source is listing events again and that
`lapsed` should come out of its registry entry. Do that, and update this section.

**Re-check:** `bun run refresh --only holodori-holodoriwiki-events` once the six-hour floor has
passed. A `fetched` with more than zero events means the wiki is back.

## 17. Star Rail — Nameless Honor pass window (Fandom) — BUILT 2026-10-16

**Source:** `https://honkai-star-rail.fandom.com/api.php?action=parse&page=Nameless_Honor&prop=text&formatversion=2&format=json` (page `https://honkai-star-rail.fandom.com/wiki/Nameless_Honor`), source id `hsr-fandom-nameless-honor`. First of the pass-window sources in `docs/superpowers/specs/2026-10-16-pass-windows-design.md`.

**What it is:** Star Rail's battle pass. Event pages state no pass dates, but this page keeps a history table, one row per run, with the version each belonged to. Each row that has not ended by `ctx.now` becomes one event titled exactly `Nameless Honor`, type `other`.

**Conduct:** `robots.txt` read with the runner's own `RobotsCache` and real User-Agent on 2026-10-16: `200`, allowed. `Allow: /api.php?action=` for `*`, no `Disallow: /` for `*`; the `Disallow: /` groups name other crawlers (GPTBot, CCBot, OAI-SearchBot, ClaudeBot, ImagesiftBot, Grok*, Semrush, serpstatbot), and the only `Crawl-delay` belongs to `ias_crawler`. Recorded in the `SOURCES` entry.

**Shape:** the second `article-table` on the page, `Image | Name | Start | End | Version`, 31 rows (2023-04-26 to 2026-09-28; verified by counting the page's `<tr>`s independently of the parser). Cells print a bare date (`September 28, 2026`). Each cell also has a `data-sort-value` with a clock (`11:00:00` starts, `03:59:59` ends) that the page ties to no zone, so it is not read.

**Precision:** day, start and end. Nothing is inferred: no clock, no region, no end for a row without one (skipped). At capture one row is live, 2026-09-28 to 2026-11-09 (4.6); each row ends on the day the next one starts. The Name cell reads `Nameless Honor <start date>`, so the title is constant and the start is the only thing that tells runs apart in the ID.

**Reuse:** the parser is `fandomtable` (`src/ingest/parsers/fandomTable.ts`). Another pass page is one `PASS_SOURCES` entry (a title, constant or built from the row's Name cell) plus a `SOURCES` entry, as ZZZ's `New_Eridu_City_Fund` is (§ 18); Genshin's `Miliastra_Pass` was tried and reverted, being in the feed already; columns are found by heading. A table headed with `Duration` is deliberately not this template (it is a version table).

## 18. ZZZ — New Eridu City Fund window (Fandom) — BUILT 2026-10-16

**Source:** `https://zenless-zone-zero.fandom.com/api.php?action=parse&page=New_Eridu_City_Fund&prop=text&formatversion=2&format=json` (page `https://zenless-zone-zero.fandom.com/wiki/New_Eridu_City_Fund`), source id `zzz-fandom-city-fund`. Second pass-window source; no parser change beyond one `PASS_SOURCES` entry (constant title).

**What it is:** the first table on the page, `Image | Name | Start | End | Version`, 20 rows (1.0, 2024-07-04, to 3.2, 2026-09-09 to 2026-10-19; counted independently of the parser). Each row not ended by `ctx.now` becomes one `other` event titled `New Eridu City Fund`, day precision. At capture (now 2026-10-16) one row is not ended (3.2) and one event is emitted. The second table (`Language | Official Name`) is not a pass table and is ignored.

**Conduct:** the `RobotsCache` gets `403` (the interstitial challenge) for this host's `robots.txt`. The repository owner read it in a browser on 2026-10-16: the `User-agent: *` group allows `/api.php?`, `/api.php?action=` and `/api.php?*&action=` and disallows only `/wiki/Special:`, `/wiki/User_talk:`, `/wiki/Template:`, `/wiki/Template_talk:`, `/wiki/Help:`, `/wiki/User:`, `/wiki/UserProfile:` (and language variants); `Disallow: /` applies only to named crawlers (SemrushBot, serpstatbot, GPTBot, ImagesiftBot, CCBot, OAI-SearchBot, ClaudeBot, GrokBot, xAI-SearchBot, xAI-Grok, GrokApp, xAI-Bot); `ias_crawler` has `Crawl-delay: 1`. With the standing `--assume-robots-on-403` decision that covers this source. The API answered `200` to the real User-Agent for the single fixture fetch.

## 19. Infinity Nikki — Mira Journey window, from its version (Fandom) — BUILT 2026-10-16

**Source:** `https://infinity-nikki.fandom.com/api.php?action=parse&page=Version&prop=text&formatversion=2&format=json` (page `https://infinity-nikki.fandom.com/wiki/Version`), source id `nikki-fandom-mira-journey`, parser `fandomversion` (`src/ingest/parsers/versionTable.ts`).

**What it is:** Mira Journey has no dated page. The `Version` page dates *versions*: three tables headed `Version Name | Version Number | Release Date | End Date | Duration` (2.x, 1.x, prerelease), 25 rows in all (counted independently of the parser), e.g. `The Feather of Justice | 2.10 | September 23, 2026 | October 29, 2026 | 36 Days`. A version stands in for the pass only because the owner confirmed in game, 2026-10-16, that the pass ends with it (it read 13d 19h at 00:47 UTC, ending 2026-10-29 with version 2.10). That claim and its evidence are one entry in `VERSION_PASSES`, keyed by source id; the event's summary repeats it (`Follows version 2.10 (The Feather of Justice). That the pass ends with the version was confirmed in game, 2026-10-16.`). Rows already ended are skipped, a row without a readable end is skipped; at capture exactly one row survives, titled `Mira Journey`, from 2026-09-23 (day precision). **Its End Date is the version's last day**, not the day it ends: the owner's timer on Europe put the end between 19:47 and 20:47 UTC on 2026-10-29, which is Asia's 04:00 reset opening the 30th. So the entry carries `endsAfterLastDay: { clock: "asia" }` and the event ends at exactly 2026-10-29T20:00Z for every server. Read as an ordinary day-precision end it would have left the calendar 9 to 24 hours early, before the pass did. Nothing is region-scoped.

**Not the history-table reader:** `fandomtable` refuses any table with a `Duration` heading and this reader requires one, so neither claims the other's page (tested across every fixture).

**Conduct:** same host as `nikki-fandom-events` (§ 11), whose recorded robots reading (the standard Fandom file) applies. The `RobotsCache` with the real User-Agent got `403` (the interstitial challenge) on 2026-10-16, so that reading and the standing `--assume-robots-on-403` decision cover it. The API answered `200` to the real User-Agent for the single fixture fetch.

**Reuse:** Endfield's wiki.gg source can copy the entry shape (title, stated link, evidence); whether it shares this reader is its own call, as wiki.gg's markup differs.

## 20. Where Winds Meet — BUILT 2026-12-14 on Game8, with an owner-granted year rule

Three candidates, each fetched once with the runner's User-Agent through `RobotsCache`:

- **Game8, "List of Events and Seasons" (`https://game8.co/games/Where-Winds-Meet/archives/568663`)
  — the only usable one, and it stops at our date rule.** Permitted by `game8.co/robots.txt`, HTTP
  200, and actively maintained: `Ongoing Season` (`Season 5: Ever Aflame`, `Season Duration: October
  15, 2026 – January 7, 2027`), `List of Ongoing Events` (19 rows, `Event | Details`), then the
  previous seasons and 99 previous events. Each event's Details cell reads `Event Duration: December
  18 - January 1`, an `<hr>`, then a one-line blurb — a good summary. But **the ongoing rows state no
  year**, while the previous rows do (`October 29 - November 14, 2026`). `parseMonthDayRange` returns
  null for a range with no year by design (`docs/INGESTION.md` § year inference: "Dates without a
  year… Unsupportable"), so `game8Parser` yields 0 events. Only the season row is datable as
  printed. Two small parser gaps would also need closing: `DETAILS_DATE` knows `Availability:` and
  `Date Start:` but not `Event Duration:`, and the date slice must stop at the `<hr>`. The list also
  keeps rows that have ended (`Swallow's Offer`, `November 13 - December 10`, on 2026-12-14), which
  `liveCount` and the client already handle.
- **`www.whereguildsmeet.org/events/game` — permitted, unreachable.** The owner read its robots.txt
  in a browser on 2026-12-14: `User-Agent: *` has `Allow: /` and disallows only account, admin,
  `/api/` (except a few named paths), `/events/new` and `/events/*/manage`, so `/events/game` is
  allowed. But both robots.txt and the page answer our client with HTTP 429 and a "Vercel Security
  Checkpoint" JavaScript challenge, which only a browser passes. Declined: getting past it would
  mean impersonating a browser (§ Scraping conduct).
- **`wherewindsmeet.wiki.gg`** — robots.txt answers 200, but `/wiki/Events` is a 404 (no article).
  **Fandom** (`wherewindsmeet.fandom.com`) answers robots.txt with the usual 403 challenge; no owner
  reading is on record for that host, and no maintained events page was found, so it was not fetched.

**Built.** The owner allowed a narrow year rule for this one table on 2026-12-14: `wwm-game8-events`
sets `yearlessNear`, which dates a bare `Month D - Month D` to the year nearest the build, crossing
New Year when the end month is earlier, never a year starting over 60 days ahead, and no span over 120
days (`docs/INGESTION.md`). On 2026-12-14 the page yielded the season and 16 of its 18 ongoing rows:
`Escape from Windkov` printed an inverted range (`September 23, 2026 - January 6, 2026`) and
`Campaign Heroes Compendium` a release with no end, and both are dropped rather than guessed. The game
is registered as `wwm`, on one worldwide 21:00 UTC reset pending the owner's in-game check.

## What every one of these costs, beyond the source

Adding a game is never only a `SOURCES` entry:

- a `GameId` in `src/shared/schema.ts` — an enum value that becomes the first segment of every
  completion key for that game, forever;
- a `GAMES` entry in `src/shared/games.ts` (name, short, hue, studio, `dailyTasks`), plus
  `resetOffsets` / `resetHourLocal` **only where the clock is evidenced** — by the source, as Nikke's
  is, or by Game-Time-Master, as Stella Sora's is (`AGENTS.md` § Event IDs);
- a fixture in `fixtures/<game>/` and a test asserting parsed output, one commit per game
  (`docs/FEEDBACK.md` P1 step 4);
- the lane arriving switched off for existing readers via `adoptNewLanes`, which is automatic but
  worth remembering when checking the app after a build.

## Recommended order

Steps 1 through 5 were done on 2026-08-19, and step 6's declines are now written into `AGENTS.md`
§ Scraping conduct. Every game assessed in the § P1 pass is now built or declined with its reasoning
recorded, and the two decisions it raised — Nikke's permission and Infinity Nikki's timezone — have
both been made. What is queued is the two live finds of the § 12 sweep:

1. **MementoMori** (§ 12a) — the cheapest adapter available today: a `GameId`, a `GAMES` entry, one
   `SOURCES` entry, a fixture and a test, with no parser change. Seven events parse out of a
   seven-row table and six of them are live.
2. **Fire Emblem Heroes** (§ 12b) — better data and a real cost: a ninth Game8 column shape, a
   single-date `MM/DD/YYYY` reader, and a decision about the 180-day rule, which one legitimate
   seven-month banner breaks. Two commits, parser then source, with the vocabulary widening diffed
   across every fixture and snapshot as Umamusume's was.

Below that, in descending order of value: re-check `grayravens.com` if it ever puts its schedule in
a table, re-check Azur Lane if `koumakan` ever drops `ai-input=no`, and re-check `marisaimpact.com`
if it ever prints a year (§ 13). None is worth a pass until something changes upstream.

## Appendix — reproducing the checks

```bash
UA='gacha-event-tracker/1.0 (+https://gitea.lucaswinther.info/lucasw89/gacha-event-tracker)'

# conduct
curl -sS -A "$UA" https://iopwiki.com/robots.txt
curl -sS -A "$UA" -D - -o /dev/null https://stellasora.miraheze.org/wiki/Main_Page   # Content-Signal?

# the pages
curl -sS -A "$UA" https://iopwiki.com/wiki/GFL2_Events                > gfl2.html
curl -sS -A "$UA" https://stellasora.miraheze.org/wiki/Main_Page      > stellasora.html
curl -sS -A "$UA" 'https://nikke-goddess-of-victory-international.fandom.com/api.php?action=parse&page=Event&prop=text&formatversion=2&format=json' > nikke.json
curl -sS -A "$UA" https://game8.co/games/Chaos-Zero-Nightmare/archives/559899 > czn.html
curl -sS -A "$UA" https://marisaimpact.com/robots.txt                 # comments only, no directive
curl -sS -A "$UA" https://marisaimpact.com/calendar90                 > hi3-v90.html

# the § 12 sweep: hubs first, then the schedule page each one turned out to have.
# `--rate 30/m` keeps one request every 2s to a single host, per AGENTS.md § Scraping conduct.
for g in Black-Beacon Brawl-Stars Destiny-Rising Diablo-Immortal Epic-Seven \
         fire-emblem-heroes Fire-Emblem-Shadows gundam-uce MementoMori \
         Mongil-Star-Dive Pokemon-Champions Pokemon-UNITE Tower-of-Fantasy; do
  args+=(-o "hub-$g.html" "https://game8.co/games/$g")
done
curl -sS --rate 30/m -A "$UA" --compressed -w '%{http_code} %{url_effective}\n' "${args[@]}"

# how stale is it? — the first question, and the cheapest
grep -o 'Last updated on:[^<]*' mmori.html

# does an existing parser read it? (offline, once a source id exists)
bun run parse czn-game8-events czn.html --json
```

Facts stated above that a future reader may want to re-check, with how they were established:

| Claim | How it was checked |
|---|---|
| game8 has no wiki hub for Nikke, GFL2, PGR, Azur Lane, Guardian Tales, Stella Sora, Aether Gazer | `HEAD https://game8.co/games/<Name>` → 404 for each, 200 for Umamusume-Pretty-Derby and Chaos-Zero-Nightmare |
| The `game8` parser already reads the CZN page | ran `game8Parser.parse` against the fetched bytes: 4 events, 2 correctly skipped for a missing start |
| `fandom.ts`, `akwiki`, `wikigg`, `bawiki`, `holodori` cannot read the new pages | `canParse` returned `false` for every combination tried |
| CI can fetch wiki.gg and Miraheze | `git log --name-only -- snapshots/` — `github-actions[bot]` commits carry `arknights-akwiki`, `endfield-wikigg`, `ba-bawiki` |
| A Fandom `robots.txt` 403 means the source is skipped, not failed | `src/ingest/robots.ts` `RobotsCache.load` — `status >= 400` other than 404/410 → `usable: false` |
| On a served address Fandom answers the runner's own client, and only `curl` was challenged | `bun -e` with `RobotsCache` + `DEFAULT_USER_AGENT` → `allowed`, `robots.txt ok`, all four sources; `curl` → `403` 8/8 with both a bare and a Chrome `User-Agent` |
| A served address is still a precondition, so that is not schedulability | run `a60eb66` (17:46 UTC, `ubuntu-latest`) → `skipped_robots` on all four Fandom sources, same Bun client, alongside nine game8 `202`s |
| All thirteen § 12 hubs exist | `GET https://game8.co/games/<Name>` → `200` for every one |
| The `game8` parser already reads the MementoMori events page | ran `game8Parser.parse` against the fetched bytes: 7 events from the 7 data rows of `Current Events \| Duration` |
| The FEH page is unreadable by shape, not by two header words | `columnLayout` finds no range column at all — `Availability` is a start and `End` is its own column, and `readStartEndTable` wants the rowspan `Start`/`End` pair |
| Game8's structural check rejects the Pokémon UNITE page | `game8Parser.canParse` → `false`; the page has 25 `a-table` matches and zero `a-header--3` |
| A hub's nav is not an index of its pages | the UNITE, Champions, Gundam and Black Beacon schedule pages exist and are linked from none of the hub navigation scanned; found by web search |
| `marisaimpact.com` states no year on any calendar | stripped tags from `/calendar89` and `/calendar90` and grepped the text for `20\d\d` — zero matches on either |
| Its calendar URL is per-version, with no stable alias | `/calendar90` is `200` and covers `Aug 20 - Oct 22`; `/valk/calendar90` — the scheme its own `og:url` uses — is `404`; the nav links only `/calendar88` and `/calendar89` |
| Its schedule is not behind an API | `GET /calendar90/__data.json` returns 144 bytes: an `ogImage` URL and nothing else |


## Redeem codes source (2026-10-16)

Genshin codes use https://game8.co/games/Genshin-Impact/archives/304759, separately from events.
One descriptive-agent robots request and one page request returned HTTP 200 during capture; no
access workaround or repeated source fetch was used. The raw page and capture metadata are pinned
as fixtures/genshin/game8-codes-2026-10-16.*, with ten independently counted current codes. The
parser reads actual code inputs/current reward rows and excludes expired programme sections; a
future-dated programme fixture variant verifies that still-current programmes are admitted.
Unannounced expiry remains null. A printed calendar date is expiresOn, never a fabricated exact
expiresAt instant. Attribution is retained on every code.

src/ingest/codes/registry.ts registers a count-only refresh source. The existing runner shares robots,
six-hour floors, conditional requests, per-host spacing and snapshot gates across event/code sources.
Event adapter schemas are unchanged. scripts/build-codes.ts builds data/codes.v1.json offline from
snapshots or fixtures and preserves observation timestamps in snapshots/codes-first-seen.json.
Code newness is per game; redemption is per local game/server account and never clears newness by
itself. No code row is synthesized into the event feed.

## Redeem codes for eight more games (2026-10-18)

Codes now come from Game8 for Star Rail (archives/410296), ZZZ (435683), Wuthering Waves (453149),
Endfield (571509), NTE (593718), P5X (531770), Chaos Zero Nightmare (557967) and Umamusume (536130),
beside Genshin.
- **Capture.** game8.co's robots.txt has no rule for our User-Agent or these paths. Each page was
  fetched exactly once with the refresh User-Agent, 2s apart, all HTTP 200, and pinned as
  `fixtures/<game>/game8-codes-2026-10-18.*`.
- **Parser.** The pages share Game8's copy-input markup but not their headings or columns.
  `parseGame8CodeTable` reads the section under each page's own "active codes" heading
  (`src/ingest/codes/registry.ts`), skips any table there that says its codes have expired
  (Wuthering Waves keeps one at the top), and reads the reward from the other cells, or from the
  code's own cell when they share one (Wuthering Waves, P5X).
- **Expiry stays null.** The pages print "Expires TBA" or a date range without a year, and a guessed
  year would be a fabricated date.
- **Umamusume.** When no code is active, the page states "No Publicly Released Codes Yet" or "There
  are currently no active redeem codes available" above its `Past Redeem Codes` archive (pinned
  `2026-12-14` after `Grandmasters1201` moved under `<h3>Past Redeem Codes</h3>`), which lets its empty
  read be stored (`statesNoEvents`). A changed page still fails the gate.
- **Spot-checked against the live pages:** Star Rail's six codes, WUTHERINGGIFT, Endfield's
  ENDFIELDSTEAM / ENDFIELDGIFT / ENDFIELD4PC, CZN's NIGHTMARECARNIVAL and P5X's WEBSTORE1YEAR.

**Infinity Nikki is not added.** Game8 stopped updating its Nikki guides and the codes page is still
titled "All Infinity Nikki Codes (July 2025)", so its twelve "active" codes cannot be presented as
current. The other games (Arknights, Blue Archive, FGO, hololive Dreams, GFL2, Stella Sora, Nikke,
Honkai Impact 3rd, PGR, Reverse: 1999) have no Game8 codes page. Searches found only general blogs,
which are not assessed yet.

**Where to redeem** (`src/shared/redeem.ts`). Each game with a codes source shows its in-game route,
taken from its Game8 page's "How to redeem" section. An official web page gets a button only when the
page links one on the publisher's domain. Today that is Genshin, Star Rail and ZZZ on hoyoverse.com,
Silver Palace on elementagames.com (added 2026-12-14 alongside `silverpalace-game8-codes`), and
Umamusume on cygames.com (`webstore.cygames.com/en/serialcode/umamusume_en`, linked in Game8's iOS
redemption section as of 2026-12-14).
Chaos Zero Nightmare names an official coupon page without linking it, and no URL could be confirmed,
so it shows the in-game route only.

**Refreshing.** These are game8 pages, so the CI caveat in AGENTS.md § Scraping conduct applies: if the
runner is refused, they refresh by hand like the event pages.

## Infinity Nikki — Mira Journey: the version table lapsed (2026-11-07)

> **Outcome: kept, and recorded as lapsed.** `nikki-fandom-mira-journey` answers and parses, but the
> wiki's `Version` table stops at 2.10, which ended 2026-10-29. The source stays registered with
> `lapsed` set, so it recovers by itself and refresh says when to take the record out.

The owner read the game on 2026-11-07: version 2.11, updated October 29. Mira Journey read 19d 15h at
about 02:15 UTC, implying 26 Nov between about 17:15 and 18:15 UTC.

**No replacement exists on this wiki.** The `Mira_Journey` page has a dated table, but its newest row
is 2.7, and the newest `Mira Journey/<date>` subpage is 2026-06-23.

**Readers see no Mira Journey for now, deliberately.** The 19d 15h is a rounded reading and mints no
timestamp. Several live events on `nikki-fandom-events` also end 26 Nov, which fits, but the pass's end
is only ever taken from a version row the wiki states (`VERSION_PASSES` in
`src/ingest/parsers/versionTable.ts`), and there is none. If 2.11's row appears, compare its End Date
with this reading.

**The 2.11 update notice is more exact than the wiki, and also shows the gap is wider than the pass.**
Read in game by the owner the same day, it states times in UTC-7:

- Events closing October 29, 12:49 UTC-7, which is 19:49 UTC. That falls inside the 2026-10-16 pass
  reading (19:47-20:47 UTC), so version 2.10 appears to have closed about 11 minutes before the 20:00
  UTC that `endsAfterLastDay: { clock: "asia" }` gives. Whether the pass closed with those events is
  not established.
- Winter Prologue world quests and Snowlit Encounters random quests earning diamonds until November
  20, 10:29 UTC-7, which is 17:29 UTC. No row in `nikki-fandom-events` starts after 2026-09-23, so this
  event, like the rest of 2.11, is not in the feed.

The notice lives in the game, so no adapter can read it (AGENTS.md § Three constraints, and it is not
a page we can fetch).

**2026-12-14 update (`nikki-fandom-events` also lapsed, plus P5X audit).** Once Version 2.10's last
dated rows on `nikki-fandom-events` ended on 2026-11-26, the wiki left all sixteen rows inside `Current
Events` while `Upcoming Events` reads "There are no Events in this category." That yields zero active
events with `statesNoEvents: false` and caused 36 consecutive failed refresh cycles (`BROKEN: 1`).
`nikki-fandom-events` now carries `lapsed` alongside `nikki-fandom-mira-journey` so scheduled refreshes
warn rather than fail and recover automatically if editors resume updating the wiki. The same
2026-12-14 live audit found Persona 5: The Phantom X's Game8 pages (`532244` events, `532248` banners)
have not added new rows since mid-October (their latest ended 2026-11-12, reported as `staleSources`;
even its client-side `full_calendar` widget `data-id="82"` renders zero December 2026 events in a
browser); `megamitensei.fandom.com` has no P5X events schedule and `lufel.net` is a client-rendered
web app.

## Game8 `full_calendar` widgets and 2026-12-14 Game8 audit

Seven Game8 event pages carry `<div class="full_calendar" data-id="<id>"></div>` above their HTML
tables (`genshin` 20, `hsr` 35, `zzz` 59, `p5x` 82, `endfield` 84, `nte` 111, `wuwa` 127). In a
browser, Game8's script fetches `https://game8.co/api/calendars/<id>.json`. Checked on 2026-12-14
with `RobotsCache` and `DEFAULT_USER_AGENT`: `robots.txt` does not disallow `/api/calendars/`, but
direct requests to `api/calendars/59.json` and `api/calendars/82.json` return HTTP `403` with
`{"header":{"code":403,"message":"指定された操作の権限がありません"}}`. Per AGENTS.md § Scraping
conduct, we do not spoof browser headers or sessions to bypass that permission check.

Across all 11 Game8 event/banner pages and all 10 Game8 code pages audited on 2026-12-14:
- **HTML tables current and parsing cleanly:** `genshin-game8-events`, `hsr-game8-events`,
  `wuwa-game8-events`, `endfield-game8-events`, `nte-game8-events`, `czn-game8-events`,
  `uma-game8-events`, `silverpalace-game8-events`, `silverpalace-game8-banners`, and all 10
  `*-game8-codes` pages (every skipped copy-input was verified to sit inside an expired section).
- **Calendar widget updated while HTML tables lagged:** `zzz-game8-events` (`archives/457176`, where
  `59.json` lists December 2026 Version 3.4 events in a browser while the HTML tables below stop at
  2026-12-01; covered via `zzz-fandom-events`).
- **Stale in both the widget and HTML tables:** `p5x-game8-events` (`archives/532244`, last updated
  2026-10-14; `data-id="82"` is also empty for December 2026 in a browser).
- **Three additional table sub-shapes found during the audit and added to `game8.ts` / `dates.ts`:**
  1. `hsr-game8-events` (`Recurring Events` -> `4.7 Phase 2 Aptitude Showcase`): a spanning
     `<td colspan="2">` cell printing `Duration: December 02, 2026 - December 22, 2026` after `<hr>`.
  2. `czn-game8-events` (`Virtual Tactical Simulation - Blazebell`): two per-character rows in one
     detail table (`Dahlia Duration | December 2 to December 23, 2026` and
     `Rita Duration | November 24 to December 15, 2026`), using `to` instead of `-` (pinned as
     `fixtures/czn/game8-events-2026-12-14.*` alongside `2026-08-19`).
  3. `endfield-game8-events` (`Endfield 1.7 Events Schedule`): the 2×2 image grid that printed bare
     `07/16` in August now prints full `MM/DD/YYYY - MM/DD/YYYY` ranges on its four Version 1.7 cells
     (three corroborating/pairing with `endfield-wikigg-events`, plus `Combat Drills`; pinned as
     `fixtures/endfield/game8-events-2026-12-14.*` alongside `2026-08-14`).

### Zenless Zone Zero post-deploy source notes (2026-12-14)

While `zzz-game8-events` (`archives/457176`) keeps its December 2026 schedule inside the HTTP-`403`
`api/calendars/59.json` widget, three ZZZ surfaces were inspected on 2026-12-14 to explain and
expand `zzz-fandom-events`:

- **`zzz-fandom-events` (`zenless-zone-zero.fandom.com/wiki/Event` via `api.php?action=parse`):**
  `Upcoming` is currently empty and `Current` holds 8 rows under `Event | Duration | Type(s)` —
  there is no description column, so every row emits `summary: null`. Since 2026-12-14 each row's
  own `/wiki/<Event>` article is read by the bounded article reader (`scripts/refresh-articles.ts`,
  `ARTICLE_DIRS`) for the in-game description in its lead and its infobox end. Five rows carry closed date ranges (`Myriad Endgame`,
  `Annihilation Simulacrum`, `All-New Program`, `Lost in a Theatrical Dream`, `The Final Callback`)
  and three carry open-ended `<start> – TBA` durations (`ChaPanda × Zenless Zone Zero` Sep 2025,
  `Battle Trial: Tidal Wave` Mar 2026, and `Zenless Zone Zero x Honkai: Star Rail` Dec 2, 2026),
  which `fandom.ts`'s closed-range `parseFullRange` check skips. The owner chose on 2026-12-14 to
  keep them excluded, so long-running modes like `Battle Trial: Tidal Wave` do not clutter the list.
- **Game8 ZZZ Banners (`https://game8.co/games/Zenless-Zone-Zero/archives/435687`, "Zenless Zone
  Zero Banner Schedule | Current and Upcoming Signal Searches"):** HTTP `200`, permitted by
  `game8.co/robots.txt`, and actively maintained in static HTML tables (`Current Signal Search
  Banners` and `Upcoming Banners`). Verified against `game8Parser.parse`: parses **out-of-the-box**
  with zero parser edits to 4 live/upcoming Version 3.4 banners (`Sunbringer Debut Banner - Burning
  Night Into Day` Dec 2–Jan 12, `Robin Debut Banner - Radiant Timbre` Dec 2–Jan 12,
  `Kafka Debut Banner - Final Act's Nocturne` Jan 1–Jan 21, and `Alice Rerun Banner - Sworn to
  Noble Courage` Jan 1–Jan 12) while fencing off `Past Signal Search Banners`. Registered as
  `zzz-game8-banners` on 2026-12-14 at the owner's request (`fixtures/zzz/game8-banners-2026-12-14.*`).
- **Game8 ZZZ Version 3.4 hub (`https://game8.co/games/Zenless-Zone-Zero/archives/633149`):** under
  `All Upcoming 3.4 Events`, carries a 16-row `Events | Event Description` table with one-sentence
  blurbs for 15 Version 3.4 events, **no date column**, and a per-version archive URL that rotates
  every patch — making per-event Fandom article leads the cleaner, version-independent source for
  ZZZ descriptions.
