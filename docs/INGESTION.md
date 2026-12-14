# Ingestion Pipeline

Six stages, run per source. Every stage writes its outcome to `ingest_runs` so a failure two days
ago can be diagnosed without re-running.

```
fetch → parse → merge → validate → reconcile → gate and publish
         │                                            │
    (sanitize)                                        └──► quarantine
```

Sanitizing is stage 2.5 rather than a stage of its own: it is wired into the adapter seam, so it
runs on every source without the pipeline arranging it.

## No LLM

Event data is extracted by deterministic code only. There is no model call anywhere in this
pipeline, no API key, and no per-run cost.

This is a deliberate constraint, not an omission:

- A source that cannot be parsed deterministically **does not get an adapter.** Report it rather
  than reaching for inference.
- Parser output is reproducible — the same fixture always yields the same events, which is what
  makes the fixture tests meaningful.
- Iterating is free and offline: `bun run parse <adapter-id> <fixture>`.

If a source's markup is too unstable to parse, the answer is a different source, not a model.

## Three layers: parsers, adapters, merge

The layering is what makes a second, third, or tenth source cheap.

| Layer | Answers | Lives in | Scope |
|---|---|---|---|
| **Parser** | "How is this *site* laid out?" | `src/ingest/parsers/` | One site template, many games |
| **Adapter** | "Which URL, for which game, via which parser?" | `src/ingest/adapters/index.ts` | One page |
| **Merge** | "These sources disagree — now what?" | `src/ingest/merge.ts` | One game, many sources |

Consequences worth internalising:

- Adding a source for a site already parsed = **one entry in `SOURCES`**. No new parsing code.
- Adding a new *site* = one parser module + its `PARSERS` entry, then adapters as above.
- A game may have any number of sources. `parseGame(game, documents, now)` runs them all and
  merges.

### Parsers in the tree

| Parser | Site | Sources using it |
|---|---|---|
| `game8` | game8.co article calendars | Genshin, Star Rail, Wuthering Waves, ZZZ, Endfield, NTE, Persona 5: The Phantom X, Chaos Zero Nightmare, Umamusume, Silver Palace (events + banners) |
| `wikigg` | wiki.gg MediaWiki `mp-event` templates | Endfield |
| `akwiki` | arknights.wiki.gg's `mrfz-wtable` "Ongoing/upcoming" table | Arknights |
| `fandom` | Fandom wikis via the MediaWiki `action=parse` API — five page templates: `Event \| Time Period \| Version` wikitables, FGO's picture-fenced `ONGOING EVENTS` blocks, Nikke's `Event \| Start(UTC+9) \| End(UTC+9)` tables, Infinity Nikki's `Event \| Duration \| Description \| Type` article-tables, and HoYo's `Event \| Duration \| Type(s)` tables | Reverse: 1999, Fate/Grand Order, Nikke, Infinity Nikki, Genshin Impact, Zenless Zone Zero |
| `fandomtable` | Fandom's dated **history table** via the same `action=parse` API — one `article-table` headed `Name \| Start \| End` (plus Image/Version), a row per run of a battle pass, found by heading rather than column position and skipped when its heading row names `Duration` (that is a version table). Titles come from a per-source `PASS_SOURCES` entry; only rows not yet ended by `ctx.now` are emitted, at day precision; a table whose dated runs have all ended states no events | Star Rail (Nameless Honor), ZZZ (New Eridu City Fund) |
| `fandomversion` | Fandom's **version table** via the `action=parse` API — tables headed `Version Name \| Version Number \| Release Date \| End Date \| Duration` (the `Duration` heading is what `fandomtable` refuses, so no one table matches both). A pass is emitted for each version row not yet ended by `ctx.now`, only where the source's `VERSION_PASSES` entry states the pass follows the version, with who said so and when; day precision, unless the entry states the End Date is the last day and on whose reset the pass ends (Nikki: Asia's) | Infinity Nikki (Mira Journey) |
| `bawiki` | bluearchive.wiki's rendered `/wiki/Events` — redesigned `#eventtable` unified schedule (and legacy JP/Global tabber) | Blue Archive |
| `holodoriwiki` | holodori.wiki's rendered `/wiki/Events` — `Current Events` and `Past Events` wikitables over `Event \| Type \| Start Date \| End Date` | hololive Dreams |
| `iopwiki` | iopwiki.com's `gf-table event-period` tables — `Title \| Period (start/end) \| Server \| Type \| Comment`, one table per event and one row per server | Girls' Frontline 2 |
| `stellasorawiki` | stellasora.miraheze.org's front-page `Current Banners` module — `<time datetime>` pairs inside `stellasora-home-banner` blocks | Stella Sora |
| `arustats` | arustats.com's Next.js `__NEXT_DATA__` blob — a per-version week grid, with events carrying `startWeek`/`endWeek` **integers** rather than dates. **Estimated boundaries** — see AGENTS.md § Honkai Impact 3rd | Honkai Impact 3rd |
| `karendar` | karendar.com's server-rendered `<article>` cards under `week`, `ongoing`, and `upcoming` sections — exact UTC timestamps | Punishing: Gray Raven |

`wikigg` is the better shape by a distance: it emits ISO timestamps with one timer per server
region, so its events carry exact precision and real `regionEnds`. Prefer a source like that over a
prose wiki when both exist, and give it a higher `priority`.

`arustats` is the outlier on precision rather than on markup, and it is the only source in the
project that does not publish a date per event: its page schedules by week bucket and labels the grid
`ESTIMATED WEEK`, so every boundary it emits is an estimate. It carries `confidence: 0.4` for that
reason, against the 0.85–0.95 everything else earns, which is also what makes `mergeEvents` prefer
any real source that replaces it. Read AGENTS.md § Honkai Impact 3rd before changing it.

`fandom` is the only parser whose body is not HTML: it reads an `action=parse` JSON envelope and
takes the rendered wikitext out of `parse.text`. That is not a preference — the rendered page is
behind a Cloudflare challenge and the API is the surface the wiki's `robots.txt` allows, so the
adapter's URL is an API call and the stored snapshot is JSON despite its `.html` name (every body
`snapshots/` keeps is named `<id>.html`, whatever its content type). Its `canParse` therefore checks
the envelope as well as the table, because an error payload or a challenge page must fail loudly
rather than parse to zero events. Two page facts drive the rest of it:

- **The title is the row's `<b>`, never the cell text.** The cell leads with a banner image, and a
  missing image renders as a red link reading `File:<Event> Banner.png` — which a cell-text reader
  publishes as the event's name.
- **These pages are archives, not schedules.** All five tables list every event since version 1.1
  (154 rows, six of them unfinished when the fixture was captured), with no "ongoing" section to
  anchor on. Inclusion is therefore decided against `ctx.now`, the one parser here that does so;
  `akwiki` and `game8` can gate on a heading instead, and should where one exists.

The second Fandom source, Fate/Grand Order, shares the envelope and nothing else, so `fandom` is one
parser over two templates the way `game8` is one over seven. `canParse` and the parse branch both
route on the same check, and the differences are worth knowing before touching either:

- **The page is a choice.** `fategrandorder.fandom.com` publishes `Event_List` (Japanese server) and
  `Event_List_(US)` (English), months apart and cross-linked. The adapter reads the `(US)` one; a
  test asserts the URL, because this source shipped once off the Japanese page and every date it
  published was wrong by a server. AGENTS.md § Fandom has the rest.
- **Sections are fenced by pictures, not headings.** `ONGOING EVENTS`, `FUTURE EVENTS` and
  `PAST EVENTS` are banner images with the label in a positioned `<div>`. Only the ongoing section
  is read, and `canParse` asserts both dividers bounding it.
- **The other two sections are undatable, which is why they are skipped rather than filtered.**
  Upcoming rows give a month and no day; the 111 past tables state no year at all — unlike the
  Japanese page's, which carry it in a `MMYYYY` table id.
- **Durations name a zone but no clock** (`August 12, 2026 ~ August 26, 2026 PDT`), so the stated
  calendar day is kept as-is: there is no time of day for a UTC conversion to anchor to, and the
  start's day is half the event ID.
- **`(US)` is stripped from the title and kept in the URL.** It disambiguates the English article
  from the Japanese one, so it belongs to the article's name and not to the event's.

`bawiki` is the mirror image of `fandom`: same MediaWiki software, opposite conclusion about which
surface to read. bluearchive.wiki is Miraheze, whose `robots.txt` disallows `/w/` and `/*?action=`,
so the API is closed and the rendered `/wiki/Events` page is what `*` is allowed — and it serves our
own `User-Agent` a `200`. The parser handles both the redesigned schedule table (`#eventtable`,
shipped in September 2026) and the legacy version tabber format:

- **Redesigned schedule (`#eventtable`)**: A unified table (`Preview | Event | JP Period | GL Period | Notes`)
  plots both releases side-by-side. The parser resolves columns by name, reads English titles and links
  from `.event-region-gl` (falling back to JP if unlocalized), extracts day-precision dates from `GL Period`
  spans, and maps release badges (`data-release="rerun"`) and Notes to event types.
- **Legacy tabber format**: Identifies the schedule panel inside `<article id="tabber-Global_version">`
  by its `Name (EN)` column header rather than by position, fencing out the Japanese panel and the
  undated Mini-Event / Joint Firing Drill tabbers further down.
- **Nothing on the page states a time of day or a timezone.** Boundaries are bare `YYYY-MM-DD` (or formatted
  `YYYY/MM/DD`), so all boundaries are parsed at day precision. The subsidiary tables that carry wall
  clocks state no timezone and are left unparsed rather than read as UTC.

`akwiki` shares a host family with `wikigg` and nothing else — arknights.wiki.gg has no `mp-event`
cards, so the two are separate modules rather than one parser with a branch. Two things about that
page shape are worth knowing before touching it:

- **Every row states two schedules, CN and Global, about five months apart.** Only Global is
  published. A row with no Global line yields no event rather than borrowing the CN one.
- **Only the next boundary is machine-readable.** The countdown sits on the end while an event runs
  and on the start while it is still upcoming, so one side is exact and the other is the table's
  date — and which is which flips when the event goes live. An exact instant is therefore accepted
  only when it falls on the same UTC day as the date beside it, because `startsAt.slice(0, 10)` is
  part of the event ID and a start that moved a day would orphan every completion mark on the
  morning the event began.

### Date formats understood

All live in `src/ingest/dates.ts`, each returning null rather than inferring anything:

| Function | Shape | Seen on |
|---|---|---|
| `parseMonthDayYear` | `August 12, 2026` | Genshin detail rows |
| `parseMonthDayRange` | `August 12 - September 21, 2026` (year on the end only) | Genshin, NTE |
| `parseFullRange` | `Aug. 14, 2026 - Aug. 24, 2026` (a year each side) | Star Rail, Wuthering Waves, Fate/Grand Order, Genshin Impact (Fandom) |
| `parseShortSlashRange` | `08/09/26 - 08/30/26` | Endfield |
| `parseSlashDateTimeRange` | `2021/01/16 04:00 - 2021/01/31 03:59` | Genshin past events |
| `parseLabelledStartEnd` | `Start: January 24, 2025 End: Permanent` | Infinity Nikki |
| `parseAdjacentFullRange` | `July 30, 2026 August 13, 2026` (halves split by an `<hr>`) | Persona 5: The Phantom X |
| `parseYearFirstSlashRange` | `2026/07/30 – 2026/08/20` (year first, so field order is not inferred) | Arknights |
| `parseOrdinalDateTimeRange` | `November 9th, 05:00 - December 4th, 2023, 04:59 (UTC-5)` (ordinal days, stated offset) | Reverse: 1999 |
| `parseIsoDay` | `2026-08-04` (one boundary per column, so nothing to split) | Blue Archive |
| `parseSlashClockZone` | `08/17/2026 8:00PM (JST)` (one boundary per column, 12-hour clock, **named** zone) | hololive Dreams |
| `parseIsoClockRangeUtc` | `2026-08-06 13:00 - 2026-08-26 22:59 (UTC)` (whole range in one cell, **zone required**, nothing converted) | Girls' Frontline 2 |
| `parseIsoOffsetInstant` | `2026-08-03T21:00-07:00` (a machine-readable `<time datetime>` attribute; **offset required**) | Stella Sora |
| `parseDayMonthYearClock` | `12 August 2026`, `10 September 202604:59:59` (day-first; the offset comes from the **column header**, and a clockless boundary keeps its printed day) | Nikke |
| `parseZonelessClockRange` | `July 20, 2026 04:00 – August 10, 2026 03:49` (reads the clock and **discards** it — the page states no zone, so only the printed day is publishable) | Infinity Nikki |
| `parseOpenRange` | `Jul. 24, 2026 - End of 4.6`, `July 10, 2026 - Permanent`, `09/02/2026 - TBA` (**a year is required**, in either notation) | Star Rail, Wuthering Waves, Endfield |

**A day-precision result is 00:00Z, and that is a placeholder rather than a time.** Every reader
above returns `precision: "day"` when the source printed no clock, and stores the date at UTC
midnight because it has to store *something*. It is not a statement that the event begins or ends
then, and nothing may count down to it literally: `clockFor` resolves a day-precision boundary to
that game-day's server reset for the reader's region (`docs/DATA-MODEL.md` § Field notes).

**No parser may store a resolved boundary, and four of them must read one to decide inclusion.**
The stored value stays the printed day at 00:00Z: resolving it here would need a region the parser
does not have, and would bake one reader's server into the feed everybody downloads. But a parser
whose page carries no "ongoing" heading it can trust decides currency against `ctx.now` itself —
`bawiki.ts`, and the Fate/Grand Order, Infinity Nikki and Genshin Impact branches of `fandom.ts` —
and comparing the placeholder to `now` retires a row at UTC midnight, hours before `clockFor` calls
it over for anybody. The reader does not see a stale row; they watch the deadline they were counting
down to disappear on its last day, which is the silent drop AGENTS.md § Working on parsers calls the
dangerous failure. So those four ask `latestBoundaryMs` (`src/shared/time.ts`) when the boundary is
day-precision: the last region's reset, and therefore the instant the row is history for every
reader rather than for the earliest of them. Being generous by nine hours costs one expired row at
the bottom of a list; being strict costs a live one.

`parseOpenRange` is tried last because it is the most permissive — it accepts any leading full date
and reports no end. It reads **both** notations, month-name and slash, because which one a page uses
is house style rather than a statement about certainty: Star Rail writes `End of 4.6` after a month
name, and Endfield's Game8 page published its entire 1.5 schedule as `09/02/2026 - TBA`. Reading only
the first notation made all nine of those rows undatable, and an undatable row is dropped in silence —
the source went from one event to zero and the run reported a shape change. What it may never do is
infer a missing year: Game8's summary rows write `08/12 - 08/24`, and this being the last reader tried
means a year guessed here becomes a confidently dated event with nothing left to catch it.

**A Game8 end stated on the server's clock is kept per region.** Silver Palace's banner page writes
`Dec. 14, 2026 - Jan. 04, 2027, 11:59 AM (Server Time)`, and the dated readers above kept only the
day, so the app counted down to the morning reset, eight hours early on Europe (the owner's in-game
timer, 2026-12-14). `parseServerTimeEndRange` reads it first, as a wall time, and `game8.ts` turns that
into one exact end per region with the game's server offsets (`serverOffsetUtc`), `regionScoped: true`,
and `endsAt` the earliest. The zone is required; a bare clock still names nothing. It is the only
Game8 page that writes this form today.

**The one exception is opt-in per source, and lives outside that ladder.** Where Winds Meet's Game8
page prints its ongoing rows as `Event Duration: December 18 - January 1` and never a year, so under
the rule above the game could not be covered at all. The owner allowed it on 2026-12-14:
`SourceSpec.yearlessNear` sets `ctx.yearlessNear`, and only then does `game8.ts`'s Details reader try
`parseYearlessMonthDayRange` after every dated shape has failed. It reads only the bare
`Month D - Month D` shape, crosses New Year when the end month is earlier, picks the year (last, this
or next) whose range lies nearest `ctx.now` — but never one starting more than 60 days after it, so
a row the page leaves up long after it ended cannot flip to next year and re-mint its event ID — and
refuses a span over 120 days. A stated year anywhere
in the range is left to the ordinary readers. No other source sets the flag, and the 2026-12-14 build gave
every other source the same events, counts and summaries with the reader in place.

The open-end vocabulary is listed in two places that must agree — `parseOpenRange` decides whether the
row is datable, and `RANGE_PREFIX` in `game8.ts` strips the range off the cell to recover the blurb. A
word the first knows and the second does not still yields the event, with the leftover end tacked onto
the front of its summary (`- TBA Sign-in to get extra pulls for Typhoeus!`).

`parseAdjacentFullRange` and `parseYearFirstSlashRange` are anchored at both ends and require a year
on each half, which is what keeps them from eating prose. `August 12, 2026 Day 3 rewards are doubled`
would otherwise read "Day 3" as an end, and
`June 25, 2026 July 16/30, 2026` names *two* candidate ends — so it takes neither, and the leftover is
not shown as a summary either (a date the parser refused to trust must not reappear dressed as
information).

### The parser interface

```ts
export interface SourceParser {
  id: string;                                   // "game8"
  label: string;                                // "Game8"
  canParse(html: string): boolean;              // structural sanity check
  statesNoEvents?(html: string): boolean;       // the page says it lists none
  parse(html: string, ctx: ParseContext): GachaEvent[];
}
```

`canParse` is the redesign tripwire. Without it, a site rewrite makes every selector miss and the
parser returns zero events — which reads downstream as "this game has no events" rather than as a
failure. The adapter throws when `canParse` is false, so the run fails loudly and the previously
published events stay put.

Keep `canParse` structural, not content-based, and **do not over-fit it**. Game8's own pages differ
in attribute quote style (`class="a-table"` on Genshin, `class='a-table'` on NTE), which is exactly
the kind of variation a naive check gets wrong. Every regex in `html.ts` is attribute-agnostic for
the same reason.

**"Structural" means identity, never the presence of a row** — and that half was learned the
expensive way. `isInfinityNikkiEventPage` recognised its page by finding a *populated*
`Current`/`Upcoming` table, so when the wiki emptied both between versions (2026-09-03, § below) the
tripwire fired on a page whose markup had not changed by a byte, reported
`the source has likely been redesigned`, and reached the `broken` tier in a day and a half. A check
that reads data cannot tell a rewrite from a quiet week; a check that reads headings, ids or column
names can, because those survive an empty table. Ask what identifies the page, not what is on it.

`statesNoEvents` is the other half of that lesson, and it is optional because most pages say nothing
either way. It answers a question `canParse` and a row count together cannot: **is this source
broken, or is this game simply between patches?** Both look identical from a count of zero, so the
signal has to be the page's own words — Infinity Nikki's wiki prints "There are no Events in this
category" under both headings when it is listing nothing. A parser that implements it lets the
refresh runner store an empty snapshot as a real answer (§ Stage 1); one that does not keeps the
strict gate, which is the right default. Never infer it from an empty table: a redesign that broke
every selector yields an empty table too, and storing *that* is the silently emptied calendar the
gate exists to prevent.

### The adapter registry

```ts
const SOURCES: SourceSpec[] = [
  { id: "genshin-game8-events", game: "genshin",
    url: "https://game8.co/games/Genshin-Impact/archives/301601", parserId: "game8" },
  { id: "nte-game8-events", game: "nte",
    url: "https://game8.co/games/Neverness-to-Everness/archives/592073", parserId: "game8" },
];
```

`priority` (default 0) breaks ties when two sources disagree and neither is clearly better — give
official feeds a higher number than community wikis. Adapter ids are `"<game>-<site>-<page>"` and
are recorded on every event as `sourceId`, so any row in the feed traces back to the source that
produced it.

### Assessing a new source

| Source shape | Verdict |
|---|---|
| JSON API, or an HTML table with consistent headers | Good — write the adapter |
| Label/value or column tables with full dates including a year | Good — an existing parser may already handle it |
| Dates without a year, or no end date at all | **Unsupportable** — yields nothing rather than guessing. One owner-granted exception: a source with `yearlessNear` (Where Winds Meet's Game8 page, 2026-12-14) dates a bare `Month D - Month D` to the year nearest the page, spans up to 120 days |
| Free-form prose with no table structure | Find a different source |
| One wiki, two servers' schedules | **Read which one before writing anything.** Three sources here publish both: `akwiki` in a CN column, `bawiki` in a JP tab, `fategrandorder.fandom.com` on a whole separate page that says so in its first sentence. Every one of them parses cleanly and every one of them is months wrong for our readers |
| A clean table whose newest row is months old | **Not a source, an archive.** Check the *latest* date before writing anything: `bluearchive.fandom.com` parses perfectly and yields zero live events, which shows up as an empty lane and a permanently rejected snapshot rather than as an error |

Game8 uses at least seven page templates, a game's page may use any of them, and one page may mix
several:

1. **Label/value detail tables** — `Event Start` / `Event End` rows under a per-event `h3`, full
   dates with year *(Genshin Impact)*, or multiple `<Subject> Duration` rows sharing one table under a
   group `h3` with `to`-separated dates *(Chaos Zero Nightmare's `Virtual Tactical Simulation`)*.
2. **Column tables** — `Event | Duration | Event Details | Rewards`, one row per event, under a
   section heading. *(Neverness to Everness)*
3. **Image-grid schedules** — when cells print only a bare `MM/DD` with no year and no end date,
   **unsupportable** (yields nothing). When a headerless grid's cells print a full four-digit-year
   range (`Title (Version 1.7) 11/25/2026 - 12/23/2026`), each dated cell is read. *(Arknights: Endfield 1.7)*
4. **Combined cells** — one cell holding label, range and blurb
   (`Period: 08/09/26 - 08/30/26 During the event...`). *(Arknights: Endfield)*
5. **Rowspan Start/End pairs** — the event name spans two rows, so a flat cell reader sees
   `[title, "Start", date]` then `["End", date]`. *(Zenless Zone Zero)*
6. **Labelled cells** — one cell holding `Start: <date>` and `End: <date>` split by a `<br>`, where
   the end half is often the word `Permanent`. *(Infinity Nikki)*
7. **`<hr>`-separated pairs** — a `Event | Duration` table whose two dates are divided by a rule
   rather than a dash, so a tag-stripping reader sees only whitespace between them. The same page
   repeats each live event under its own `h3` with `Start Date` / `End Date` rows and a paragraph of
   prose; those corroborate the dates and supply the blurb the flat table lacks.
   *(Persona 5: The Phantom X)*
8. **Two schedules side by side in one `<table>`**, under a spanning label row —
   `Standard Banners | Banner | Rating | Availability | Paid Banners | Banner | …`, with the real
   header on the row below and three-cell data rows under that. The label row is *plausible*: it
   contains both column words, resolves, and puts the range at an index no data row has, so the
   table yields nothing at all with no error. `readColumnTable` therefore decides the header by what
   it produces — row 1 is tried **only when row 0 produced nothing**. *(Umamusume)*
9. **An events-summary block** — shape 7's idea one heading level down: a
   `<h3>3.6 Events Summary</h3>` section whose every event is a sub-section titled by an `h4`, over
   an `Event Duration` row and a paragraph of prose. The listing tables above it put *unlock
   conditions* where a blurb would go, so this block is the only place on the page a description
   exists, and two events are dated nowhere else. *(Wuthering Waves)*
10. **Two-column `Events | Details` and `Banner | Details` tables** — a title cell beside a single
   `Details` cell carrying labelled fields (`Availability:`, `Date Start:`, `Event Type:`, featured
   `Characters:` / `Motives:`) and trailing prose, sometimes with unclosed `<tr>` tags between rows.
   Rows stating `Event Type: Permanent Gameplay` or `Permanent Events` inside `Details` are dropped
   even when listed under Upcoming, and `Banner` tables map to `type: "banner"`. *(Silver Palace)*
11. **Spanning single-cell `Duration:` showcase tables** — an `h3`-headed table whose second row is a
   single `<td colspan="2">` containing an image, `<hr>`, and `Duration: December 02, 2026 - December 22, 2026`
   above a `Character | Rewards` breakdown. *(Honkai: Star Rail's `Aptitude Showcase`)*

Shapes 1, 2, 3 (when carrying a full four-digit-year range), 4, 5, 6, 7, 8, 9, 10 and 11 are handled. Seven Game8 event pages also embed an empty
`<div class="full_calendar" data-id="..."></div>` placeholder at the top (`genshin` 20, `hsr` 35,
`zzz` 59, `p5x` 82, `endfield` 84, `nte` 111, `wuwa` 127) that client-side FullCalendar populates
from `https://game8.co/api/calendars/<id>.json`; direct crawler requests to `api/calendars/<id>.json`
return HTTP `403` (`{"header":{"code":403,"message":"指定された操作の権限がありません"}}`), so the
HTML tables below the widget remain the only fetchable Game8 schedule (checked 2026-12-14). Before
assuming a new Game8 page will work, dump its heading/table structure and check which shape it uses —
and check **every** table, not just the obvious one. Endfield was written off as undatable on a first
pass that only inspected its `Duration` rows; its two real events were in a table further down.

**Check what ends a section, too.** Headings decide inclusion and the level is not consistent: Persona
5 puts its whole finished back catalogue behind an `<h4>Finished Events</h4>` inside a collapsed
accordion, so a reader that ignores `h4` publishes fifty dead events. Genshin uses `h4` the opposite
way — for sub-headings *within* one event ("Availability Period"), while Wuthering Waves names
each event of its summary block with one. Both are served by the same rule: an unrecognised `h4`
may **fill an empty event title but never take one**. Genshin's event has already claimed the slot
by the time its labels arrive, so they cannot rename it; Wuthering Waves' block sits under a
*recognised* section heading, which leaves the slot empty for the `h4` that is the only name on
offer.

That last part is why `events summary` is in the section vocabulary rather than left to fall
through. An unrecognised heading is read as an event name, so falling through would spend the title
on the section and leave every `h4` beneath it unable to take it back — publishing
"3.6 Events Summary" as an event and dropping the ten real ones under it.

## Stage 1 — fetch

- Send `If-None-Match` / `If-Modified-Since` from `sources.etag` / `last_modified`. A `304` ends
  the run as `skipped_unchanged`.
- `User-Agent: gacha-event-tracker/1.0 (+https://gitea.lucaswinther.info/<owner>/gacha-event-tracker)`.
- Honor `robots.txt`; cache parsed robots per host for 24h. **Fail closed** — a `robots.txt` that
  5xxs or times out means "do not fetch", because a permission we could not read is not a
  permission we have. A 404 means no restrictions.
- **`--force` sets the 6h floor aside for one run**, and nothing else: conditional headers still go
  out (so an unchanged page is a `304`, not a re-serve), per-host spacing still applies, robots still
  decides, and there are still no retries. A source that was not due and is *also* disallowed stays
  skipped, for the reason that actually matters. Refused under CI — a schedule that forces every
  cycle is a shorter interval with extra steps. Every source asked early is listed in
  `summary.forced` and warned about; a run that was due anyway is never reported as forced, because a
  summary that cried "forced" on an ordinary run would train the reader to ignore the word.
- **One narrow exception, opt-in per run: `--assume-robots-on-403`.** For a host that will not serve
  us `/robots.txt` at all, while the surface we actually read answers our own User-Agent with a
  `200`, the gate fails closed and the source can never refresh — even though its rules are known,
  because a person read them in a browser and wrote them into AGENTS.md § Scraping conduct. The flag
  makes the run proceed on that recorded permission. Four things bound it:
  - It applies to `403` **only** — a 401, a 5xx or a soft 404 are still "we do not know".
  - **The `403` must be an interstitial challenge, not a refusal** (`isInterstitialChallenge`). A
    managed challenge is an edge saying "prove you are a browser", a question our fetcher cannot
    answer and the site's operators never asked, which is what makes a human reading the rules a fair
    substitute. A bare `403` is the site itself refusing us, and this flag has never been permitted
    to talk over that — it claimed as much from the start and could not tell the two apart, so it
    did. Detection is Cloudflare's own `cf-mitigated: challenge` header, falling back to the
    challenge page's markers; a `403` whose body cannot be read is unclassifiable and therefore not
    excused.
  - It never overrides a `robots.txt` we *could* read, so a file that disallows us still says no.
  - **The cron passes it, unlike `--force`.** A standing decision (2026-08-20): four Fandom sources
    skip on a challenged `robots.txt` every cycle, and four stale calendars are the worse failure for
    a product that sells trustworthy end dates. `--force` remains gated on `runAttendance` — a person
    or a `workflow_dispatch`, never a `schedule` — because forcing every cycle is just a shorter
    interval. The accepted risk is narrow and named: a plain `403` still fails closed, but a
    `robots.txt` *edited* to disallow us is invisible from a challenged address, so the owner re-reads
    those files by hand. The per-cycle `::warning` naming every assumed host is the compensating
    control and is pinned by tests; the dispatch input can be set to `false` to see the real state.

  Every host it applied to is named in the run's warnings and in `summary.assumedRobots` — an
  override that reports nothing is one nobody withdraws. It changes no other obligation: still one
  request per source, still six hours apart, still spaced per host.

  **Two variables decide whether it is needed at all, and they were once folded into one.** The
  client matters — a `curl` measurement said Fandom refused us while the runner's own Bun client was
  served the file — and so does the address, which the client does not rescue: `ubuntu-latest` still
  reported `skipped_robots` on all four Fandom sources using that same client. So verify a gate with
  `bun -e` and the real `RobotsCache` rather than a shell client, and verify it **from the address
  that will run it**. AGENTS.md § Fandom has both measurements.
- 20s timeout. **No retries**: a retry is a second request, and AGENTS.md § Scraping conduct says
  one per source per cycle. A failed source waits for the next cycle instead.
- **A `403` on `robots.txt` records which kind it was** — `an interstitial challenge`, `a refusal`,
  or `unclassifiable` — and names the flag that does or does not cover it. Both fail closed and skip;
  the difference is what the reader should do about it, and `robots.txt returned 403` said neither. A
  challenge is a cue to refresh by hand on the recorded permission or move the run to a served
  address; a refusal is a source to stop fetching.
- **Only `200` is a page** (plus `304` for "unchanged"). Not `response.ok` — that admits the whole
  2xx range, and `202 Accepted` is what an edge bot-manager answers with while it serves a challenge
  instead of the wiki. Admitting it fed that challenge page to the parser, which reported "yielded 0
  events" — the symptom, with the status that explained it unmentioned. `204` has no body and `206`
  is a fragment; none of them is a document.
- **Space requests to a host we have already asked this cycle** — the host's `Crawl-delay` if it
  states one, else `DEFAULT_HOST_GAP_MS` (2s). The wait is taken after the interval and robots gates,
  so a source we then skip costs nothing.
- Store raw bytes in `snapshots/<source-id>.html`, with hash/ETag/Last-Modified alongside it.

On failure: increment the failure streak, leave published events untouched, end as `failed`. A
source being down never mutates the feed. A non-`ok` status also records what turned us away — the
`Server` header, whether a `CF-Ray` was present, any `Retry-After` — because a bare `HTTP 403` reads
identically whether the page moved behind a login or a CDN decided the runner is a bot farm.

**The failure streak is read, not just written.** `consecutiveFailures` reaching
`BROKEN_AFTER_FAILURES` (3, so ~36h at two cycles a day) promotes a source from "down" to `broken`:
annotated on the run page, listed in the job summary with its status code, and counted in the
`broken` step output that `refresh.yml` fails on *after* committing. See AGENTS.md § Scraping
conduct for why that ordering is load-bearing.

**Built: `scripts/refresh-sources.ts`** (`bun run refresh`), scheduled by
`.gitea/workflows/refresh.yml`. Scheduled fetching and data refresh run exclusively on Gitea
Actions; GitHub Actions only builds and serves, and never refreshes data sources. The runner
takes its adapters, store, robots gate, fetch and clock by injection, so the whole runner is
tested offline against a fake fetch. A fetched body is *rejected* — the previous snapshot survives
— when it fails `canParse`, throws, or yields zero events; storing an empty parse would make the feed
build prefer it over the fixture and silently empty a game's calendar.

The one exception is a page that states its own emptiness: when a parser's `statesNoEvents` says the
document itself reports listing nothing, the empty parse is stored as that source's real answer and
the cycle counts as confirmed rather than failed. Without it a game between versions fails every
cycle until its next patch ships — three of them reach the `broken` tier and fail the workflow, over
a lane that is correctly empty, while the snapshot it is holding goes on ageing. The distinction is
the page's statement and never a row count, so a redesign still rejects, and the run says which of
the two it saw: `0 events — the page states it currently lists none`. One source down is a warning and exit 0; every source failing is exit 1, so CI never
commits a cycle that learned nothing.

**The fact has to reach the feed, because the runner is not the only thing that judges a zero.**
`scripts/build-feed.ts` parses the same snapshot again and records a `SourceHealth` per source, and
CI fails the build on `brokenSources` — `parsedCount === 0`. For four days from 2026-09-03 the
runner excused Infinity Nikki's quiet page and the feed build did not, so every green refresh was
followed by a red CI run on a lane that was correctly empty. The runner's verdict could not travel:
only a parser has seen the page, and by the time `brokenSources` runs there is nothing left but the
feed. So `SourceHealth.statesNoEvents` carries it, `src/ingest/health.ts` sets it, and the same rule
applies at both ends — asked only of an empty parse, taken only from the page's own words.

Two properties of that field are load-bearing rather than incidental. It is **defaulted, never
required**, for the reason `parsedCount` is: the service worker serves the last feed it downloaded,
and a required field would fail every cached feed's validation and take the offline promise with it.
And an absent value reads as `false` — the strict answer — because a feed built before the field
existed never asked the question and must not be read as having answered it.

**The rule lives in a module rather than in the script, and that is the point.**
`scripts/build-feed.ts` writes `public/`, so importing it from a test runs a build; the rule sat
where no test could reach it, which is exactly how the two ends drifted apart. `src/ingest/health.ts`
is a pure function over an adapter and a document, and `test/feed.test.ts` exercises it. Same lesson
as `brokenSources` itself, which was inline in `ci.yml` and pinned by grepping that file for a
string — proof the check existed, never that it was right.

## Stage 2 — parse

Hash the raw body (sha256) → `content_hash`. **If it matches `sources.content_hash`, end as
`skipped_unchanged`** and do no further work.

Otherwise call `adapter.parse(html, ctx)`, which runs `canParse` and then the parser. Because
parsers are pure, this stage is fully reproducible offline against the stored snapshot:

```
bun run parse <adapter-id> fixtures/<game>/<source>-<date>.html
```

**Watch the event count.** A source that changes date format or table shape makes events vanish with
no error — the parser simply matches nothing. Compare each run's `events_seen` against the previous
run and flag a large drop. A source that went from 13 events to 2 has broken, not quieted down.
This is the most likely real failure mode of a parser-only pipeline, and nothing else surfaces it.

### Stage 2.5 — sanitize

Everything a parser returns came from a page we do not control, and it is about to become React
text, JSON on disk, a `localStorage` key and eventually a SQLite row. `src/ingest/sanitize.ts` is
the trust boundary, applied in `toAdapter()`'s `parse` wrapper in `src/ingest/adapters/index.ts` —
the one seam every source passes through, so a source added tomorrow is sanitized without its
author doing anything and no parser can opt out. It runs after `canParse` and before validation.

What it does: removes script/style/comment content and residual tags; decodes entities **to a fixed
point** so `&amp;lt;script&amp;gt;` cannot resurrect as markup in a later decoder; NFKC-normalizes;
strips control, zero-width and bidi-override characters (an RTL override visually spoofs a title);
collapses whitespace; truncates to the schema's own caps at a word boundary; and requires
`sourceUrl` to be absolute http(s), falling back to the source's registered URL rather than
dropping the event.

Three constraints it holds:

- **It never touches a date.** Not a timestamp, not a precision, not `regionEnds`. Dates are the
  product's promise and the sanitizer's job stops at prose and URLs.
- **It cleans rather than drops.** The only drop is a title that sanitizes to nothing, and every
  repair and drop emits a note whose default sink is `console.warn` — silence is not something a
  future caller gets for free (§ Silent drops).
- **It does not move event IDs.** An ID is recomputed only when sanitizing actually changed the
  title *and* the incoming ID was minted the standard way. All eleven fixtures pass through with
  zero repairs and byte-identical output, which is the regression guard: IDs are localStorage keys
  and moving one orphans a reader's marks with no server-side recovery.

## Stage 3 — merge

Only meaningful when a game has more than one source; a single-source game passes straight through.

`mergeEvents(groups)` compares events across sources:

1. **Same ID** → same event; keep the higher-confidence copy. Applies within a source as well as
   across sources — an identical id is the same row seen twice, whatever it is called.
2. **Near match** — **different sources**, same game, starts within 24h, and either title similarity
   ≥ 0.80 or one title is the other with words added at one end (`titleExtends`) — → same event
   under different titles; keep the higher-confidence copy. The second test exists because a source
   qualifier scores badly on overlap: `Bedazzling Dawnstar` / `… Sign-In` is 0.67. It reads both
   ends since 2026-10-14 — a qualifier can be a category label in front, as Game8's
   `Battle Pass - …` was — and both ends keep the two-word floor, because a one-word base would
   fuse half of a patch day. A third way in is **one copy's summary naming the other's whole title**
   (two words or more, contiguous) with **both** boundaries within 24h — the page linking the copies
   itself, as Game8's selector blurbs name Fandom's events. Both ends must agree because a blurb may
   mention a *different* event ("clear X to unlock this"), and a mention never pairs a copy that
   already has a twin by title in the other source — then the blurb is naming a neighbour, such as a
   festival's shop naming the festival, and fusing would drop a real row. Measured on every two-source page held
   (2026-10-14), it fired on the two selector pairs and otherwise only where titles already matched.
   The last resort is a pair a person recorded by event ID (`src/ingest/aliases.ts`, empty today).
   **Dates alone never pair two events**: patch day puts about twenty different Genshin events on one
   window.

   **Genshin character trials have a source-identified family match** (2026-11-01).
   Game8's exact `Character Test Runs` title and Fandom's dated
   `Test_Run_-_Character_Trial_Event/YYYY-MM-DD` article describe the same trial
   phase when their starts satisfy the existing 24h guard. The article date must
   match its parsed start; unrelated challenge pages do not qualify. Character
   names are never hardcoded, consecutive banner phases stay separate, and an end
   disagreement still produces a conflict. The survivor records the other ID in
   `mergedIds`, carrying its saved progress as usual.

   **The survivor lists what it absorbed** in `mergedIds`, and the client moves readers' marks off
   those ids when the feed arrives — so a rule that starts fusing two published ids costs nobody a
   tick, with no table to edit (`docs/DATA-MODEL.md` § ID stability).
3. **Otherwise** → distinct events; keep both.

Title similarity alone would merge a rerun with its original, since reruns reuse the name. The
start-date proximity check is the actual guard; the title threshold is deliberately loose (0.80) so
that "Stygian Onslaught" and "Stygian Onslaught Event" collapse into one row rather than showing
the user a duplicate.

**Near matching is cross-source only, and that restriction is load-bearing** (2026-08-19). Fusing
two rows from *one* page overrules a distinction the publisher made on purpose, and the loose
threshold that makes rule 2 useful across sources makes it actively wrong within one: Game8's
Umamusume banner list runs `3 Star Guaranteed 1.5 Anniversary Scout (Character)` and `(Support)`
concurrently, titles differing by a single parenthetical and starting the same day. That scores far
above 0.80, and fusing them dropped a live banner off the calendar with nothing anywhere reporting
it — a silent drop, which § Silent drops ranks as the dangerous failure. Rule 1 still fuses repeats
within a source, so nothing is duplicated; the parsers dedupe by id before merge is reached anyway.

**Agreement raises confidence (+0.10) only across different `sourceId`s.** The same row seen twice
in one document is not corroboration.

**Disagreement is surfaced, never averaged.** Two sources whose `endsAt` differ by more than 24
hours produce a `conflicts` entry; the pipeline routes those to quarantine. Splitting the difference
between two dates would produce a value neither source asserts — the worst possible answer for a
product whose promise is date accuracy.

## Stage 4 — validate

Zod parse against `GachaEvent`, then calendar sanity rules. Anything failing a hard rule goes to
quarantine with `reason: 'sanity_failed'` — never to the feed.

**Hard rules (reject):**

| Rule | Rationale |
|---|---|
| `endsAt` after `startsAt` when both present | A backwards interval is always a parse error |
| Duration under 365 days | Patch cycles are ~6 weeks; a year-plus span means a misread year. Raised from 180 on 2026-09-12, when a real 336-day event arrived — see AGENTS.md § Domain rules. Until this stage is built, the rule lives only in `test/adapters/game8.test.ts` |
| `startsAt` within [now − 2y, now + 1y] | Catches century typos and relative-date misreads |
| `endsAt` null exactly when `endPrecision` is `"unknown"` | The two fields must agree |
| `regionEnds` non-null exactly when `regionScoped` | Same |
| All `regionEnds` values within 24h of each other | Region resets differ by hours, not days |
| `title` non-empty, ≤ 200 chars, not a placeholder | Catches header rows scraped as events |

Rules 1, 4, and 5 are enforced by `GachaEvent` itself in `src/shared/schema.ts`, so they cannot be
bypassed by constructing an event object directly.

**Soft rules (reduce confidence, do not reject):**

- Duration under 1 hour or over 60 days → −0.2
- Title very similar to another event in the same batch → −0.15 (likely a duplicate row)

## Stage 5 — reconcile

Diff validated candidates against currently published events.

1. **Exact ID match** → compare fields. Unchanged: no-op. Changed: update.
2. **Near match** → update the existing event, **keeping the existing ID**. This is what survives a
   wiki renaming an event without orphaning every user's completion mark.
3. **No match** → new event.
4. **Published event absent from this run** → mark `status = 'delisted'`. Never delete.

**Conflict detection.** A candidate moving an already-published `endsAt` by more than 24 hours is a
`date_conflict`. The user may have planned around the old date, so route it to quarantine regardless
of confidence.

### Scoring

Confidence records how firmly the sources pinned an event down, so the gate can hold back weak
cases. The parser assigns a base score; merge and reconcile adjust it.

```
base                                          0.95
−0.05  a boundary is day-precision rather than exact
−0.15  the end date is unknown (endsAt null)
+0.10  an independent source corroborates
+0.15  identical event parsed in a previous run
−0.20  any soft rule fired
−0.30  a date_conflict against a published event
```

Clamp to [0, 1]. `CONFIDENCE_THRESHOLD` (default 0.8) is the gate. Under the current parser a
day-precision event with a known end scores 0.85 and publishes, while one with an unknown end
scores 0.75 and is held — the intended bias.

## Stage 6 — gate and publish

| Condition | Destination |
|---|---|
| Confidence at or above threshold, no conflict | publish |
| Confidence below threshold | quarantine, `low_confidence` |
| Cross-source or cross-run date disagreement | quarantine, `date_conflict` |
| Failed a hard rule | quarantine, `sanity_failed` |
| Shape the schema does not recognise | quarantine, `novel_shape` |

A quarantined event does not block its siblings — if eight pass and two are held, the eight publish.

Publish upserts by ID in a transaction. Bump `version` and `updatedAt` only when a field actually
changed, or the freshness badge (PRD F7) becomes meaningless. Update `sources.content_hash`,
`etag`, `last_success_at`, and reset `consecutive_failures`.

## The review gate

Quarantined events surface at `GET /review` on the admin listener (`127.0.0.1:ADMIN_PORT`). See
`docs/ARCHITECTURE.md` § Why `/review` needs no auth.

- `POST /api/review/:id/approve` — writes to `events` with `extraction_method: 'manual'`,
  `confidence: 1.0`. Approving with edits is supported; the corrected value publishes.
- `POST /api/review/:id/reject` — stamps resolution only. The candidate is held again next run if
  the source has not changed, which is intended.

**Quarantine depth is the pipeline's health signal.** A growing queue means a source changed shape.
`/api/health` exposes the count.

## Testing

Every adapter ships:

1. `fixtures/<game>/<source>-<YYYY-MM-DD>.html` — a real captured page.
2. `fixtures/<game>/<source>-<YYYY-MM-DD>.expected.json` — the exact `GachaEvent[]` it produces.
3. A test running `parse` against the fixture with a pinned `ctx.now`, asserting deep equality.

`bun test` must pass with no network access.

**Regenerating `.expected.json` from the parser makes the test self-consistent, not correct.** After
an intentional change, re-verify a sample against the live page — and ideally extract the same data
a second way (a throwaway script over the fixture) to confirm counts and dates independently. That
independent check is what pinned the exact event counts on every adapter here, and it is what caught
Endfield's real events sitting in a table the first pass never read.

When a source changes shape, capture a new fixture **alongside** the old one and keep both — the old
fixture is the regression test proving the parser still handles the previous format.

`test/dates.test.ts` covers the cases that matter most: a missing year returns null rather than
guessing, impossible calendar dates are rejected, ranges crossing New Year roll the start year back,
and abbreviated months parse. `test/merge.test.ts` covers cross-source agreement, disagreement, and
rerun disambiguation. These are the last line of defense before a wrong date reaches a user.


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
  (`src/ingest/codes/registry.ts`), skips any `<h3>` subsection titled past/expired/previous inside an
  `<h2>` section (Umamusume's `Past Redeem Codes`), skips any table there that says its codes have expired
  (Wuthering Waves keeps one at the top), and reads the reward from the other cells, or from the
  code's own cell when they share one (Wuthering Waves, P5X). It also reads separate
  version/livestream `<h2>` sections (such as ZZZ's `All ZZZ X.Y Codes` / `Version X.Y Livestream
  Codes`, `Special Program Codes`, or Endfield's `Version X.Y Codes`), skipping any section whose
  prose states past-tense expiry or a passed deadline, and skipping expired or CN-only subsections.
- **Expiry.** Active tables leave expiry null unless a cell states a dated availability range after an
  `<hr>` separator (Silver Palace's `Rewards and Availability` column, which sets `expiresOn` and drops
  once expired; otherwise pages print "Expires TBA" or a date range without a year, and a guessed year
  would be a fabricated date). Separate livestream/version sections record an exact UTC `expiresAt`
  when the prose states a clock with an explicit UTC/GMT offset, or `expiresOn` when it states only a
  calendar date.
- **Umamusume.** When no code is active, the page states "No Publicly Released Codes Yet" or "There
  are currently no active redeem codes available" above its `Past Redeem Codes` archive, which is what
  lets its empty read be stored (`statesNoEvents`). A changed page still fails the gate.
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
Silver Palace on elementagames.com, and Umamusume on cygames.com.
Chaos Zero Nightmare names an official coupon page without linking it, and no URL could be confirmed,
so it shows the in-game route only.

**Refreshing.** These are game8 pages, so the CI caveat in AGENTS.md § Scraping conduct applies: if the
runner is refused, they refresh by hand like the event pages.

## Codes confirmed dead in game (2026-10-20)

A source can keep a dead code in its active table: on 2026-10-20 Game8 still listed three Genshin
codes the game refused. `CODE_CHECKS` (`src/shared/codeChecks.ts`) records each code the owner
tried and found dead, with the date. `scripts/build-codes.ts` runs `applyCodeChecks` after parsing,
which sets `confirmedDead` on the matching code (by its `["game","CODE"]` id) and returns the checks
that matched nothing; the build logs those so they can be pruned. Nothing else about the code
changes, and the check is never used to add a code. The field is optional, so `schemaVersion`
stays 1.

## Preserving source classifications (2026-11-01)

Genshin's Fandom `Type(s)` column now survives parsing as optional structured
`classification`: Miliastra Wonderland supplies a destination lane, Battle Pass
and Miliastra Pass supply a pass family, and the established TCG category families
supply a `tcg` tag. Pass-only table/version sources also identify their family;
Game8 retains its explicit Battle Pass prefix as classification while its title
normalization remains unchanged. Classification never changes an ID or a date.

`mergeEvents` retains metadata from a matched secondary source even when the
identity-priority winner lacks it. Conflicting explicit lane/activity/family
claims are reported in `classificationConflicts` and the survivor is marked
`unresolved`; the build prints those conflicts rather than choosing a destination.
Current title/date matching and `mergedIds` behavior are unchanged. Classification
is not evidence that two otherwise distinct events are duplicates.

The wire game's value remains the original source game. Client classification
resolves Miliastra's logical lane after merging, so Genshin's two sources are still
fetched once each and old cached bundles can continue validating the feed. A
small, evidenced article-family resolver supports old feeds/saved snapshots;
unknown content stays in its original category. See DATA-MODEL's source identity
section and the 2026-11-01 content-classification design.

## Confirmed ends (2026-12-14)

Some sources print only a date for an event that ends mid-day. Silver Palace's Game8 page gives
`January 24, 2027` for its launch story events and `January 25` for Starlight Gleaning, and the
day-precision reading (that game-day's 04:00 reset) put them 19 hours early and 5 hours **late** on
Europe. The game's own notice states the minute: `2027/01/25 05:59:59 UTC+8`.

`CONFIRMED_ENDS` (`src/ingest/confirmedEnds.ts`) holds such ends, read in game by the owner, and
`applyConfirmedEnds` runs last in `scripts/build-feed.ts`, after the merge and the article ends. It is
held to the routines' bar (a cited page, the day read, a note on what was seen) and is narrower in two
ways. It applies only while the source still prints `sourceDay` at day precision; once the source moves
the date or states a time, the correction stands down and the build logs `! confirmed end:`. And it
writes only the end, as one instant for every region, never `id` or `startsAt`. Prune an entry once
its event has ended.

## Article ends (2026-11-07)

Fandom's Genshin `Event` table prints a date, and the same date can mean 03:59 server time, 14:59,
17:59 or one instant worldwide. Each row's article states which, so the refresh keeps those articles
and the build uses them. Two sources are wired up, listed in `ARTICLE_DIRS`
(`src/ingest/articleStore.ts`): `genshin-fandom-events` (Genshin and Miliastra) and, since
2026-12-14, `zzz-fandom-events`. Other wikis' articles are laid out differently. Reasoning and evidence are in
`superpowers/specs/2026-11-07-exact-end-times-design.md` and `2026-11-01-genshin-event-audit.md`.

**Fetch.** After the source loop, `runRefresh` lists the live rows from the stored table and calls
`scripts/refresh-articles.ts`. It requests `action=parse&section=0`, about 8 KB, and stores the
response under `snapshots/articles/<dir>/` (`genshin-fandom`, `zzz-fandom`), asked of the source's
own wiki host; a row linking to another wiki is not read. An article is due when it was never read, when
it stated no time and 6 hours have passed, or when it stated a time and 7 days have passed since a
read that worked. The listing passes the stored ends to the parser: on a row's last day they are what
keeps it listed, and an unlisted article is deleted.

| Result of a read | Stored article | Row shows |
|---|---|---|
| Network error, any non-200 including 404, robots refusal, or a 200 that is not the API's answer | Kept | The last good time, if any |
| The API's `missingtitle`, which it sends with a 200 | Body deleted; metadata kept for the 6-hour floor | Fallback |
| A real article with no usable End | Overwritten | Fallback, logged but not warned: stubs are ordinary |

None of these touches a source's failure streak, health or broken count. A read on an assumed robots
permission names its host in the run's warning like any page does, even when the table itself was
skipped for its interval.

**Parse.** `parseArticleEnd` reads only the `<td data-source="time_end">` cell, in two shapes:
`December 15, 2026 14:59 (Server Time)` gives `regionEnds` at each server's clock, with `endsAt` the
earliest; `December 16, 2026 05:59 GMT+8` gives one instant. ZZZ prints the day first with the cell's
own label inside it (`End 12 January, 2027 03:59 (Server Time)`), on the same three server offsets
(its countdowns land on 03:59 local in Asia, Europe and America), and is read the same way; it
writes a fixed instant as `UTC+8`, read as `GMT+8` is. Anything
else is no usable time.

**Descriptions (2026-12-14).** Fandom's `Event` tables have no description column, so a row sourced
only there had `summary: null`. The article's lead quotes the in-game text in a box —
`div.description-content` on Genshin, `div.description` around an unclassed div on ZZZ — and
`parseArticleSummary` reads it, joining inline tags and breaking only at `<br>`. The lead's own
sentence ("X is an Event in Version 7.3") is never used: it says nothing. `applyArticleSummaries`
runs after the ends, matches as they do, and fills only a `summary` that is still `null` after the
merge, which itself now keeps the losing copy's summary when the winner has none (`absorb` in
`merge.ts`). An article with no box contributes nothing.

**Apply.** `applyArticleEnds` runs in `scripts/build-feed.ts` after `mergeEvents`, because the merge
keeps the higher-confidence copy, often Game8's, and would discard an end set on the Fandom row. It
matches by ID or `mergedIds`, and writes only `endsAt`, `endPrecision`, `regionScoped` and
`regionEnds`. The article's date must equal both the table's and the survivor's. If not, the row
stays as merged and the build logs `! article:`. A survivor already at `exact` is left alone.

**Currency.** `fandom.ts` retires a row on its stated end when the article agrees on the date. Without
this, a row ending 14:59 server time would leave the feed on its last day, hours before it closes.
The parser reads `ctx.articleEnds` for this alone and never writes one onto a row.

**Known exception.** Forge Realm's Temper: the Cat's Tail timer read about a day later than its article
on 2026-11-07. Recheck when the next run starts; see the audit doc.
