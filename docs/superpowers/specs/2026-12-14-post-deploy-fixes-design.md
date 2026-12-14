# Post-deploy fixes: v2 new-game adoption, `#settings/sources` clarity, and ZZZ coverage/descriptions

Date: 2026-12-14. Status: implemented 2026-12-14; the commits are named in
`src/shared/changelog.ts`. Owner decisions: add `zzz-game8-banners`; read article descriptions for ZZZ and Genshin;
keep open-ended `– TBA` rows excluded; and merge Fandom and Game8 copies so neither loses the other's
description.

## Context

Following deployment of commits `a4e56f93..824c2ac2` to `https://gacha-event-tracker.lucaswinther.info/` (verified serving `events.v1.json` generated at `2026-12-14T15:22:42.739Z` with 196 events across 21 games), the owner inspected the live site with an existing v2 `localStorage` profile and reported:

1. Silver Palace does not appear anywhere in their UI.
2. On `#settings/sources` (`Data & sources`), `zenless-zone-zero.fandom.com` appears twice, and it looks as if new parsed results might not be added.
3. Only 5 Zenless Zone Zero events appear, and none of them have descriptions.

---

## Problem 1 — Existing v2 saves never adopt newly added built-in games

### Evidence & root cause

1. `ReaderApp.tsx` (lines 143–154) passes all feed games to `openReader`:
   ```ts
   const opened = await openReader(
     localStorage,
     [
       ...new Set([
         ...feed.sources.map((s) => s.game),
         ...feed.events.map((e) => e.game),
         "miliastra",
       ]),
     ],
     new Date().toISOString(),
     mintAccountId,
   );
   ```
2. `openReader` (`src/client/state/reader/open.ts:24`) calls `initializeReader(storage, games, at, mint)` (`src/client/state/reader/store.ts:51-81`).
3. Inside `initializeReader`:
   - When `gacha-tracker:v2:reader` does **not** exist (`saved === null`), `migrateLegacy(raw, games, at, mint)` (`src/client/state/reader/migration.ts:43-185`) runs `adoptNewLanes(games, originalPrefs.knownGames, originalPrefs.hiddenGames)` and creates an `Account` + `emptyAccountData()` for every game in `games`.
   - When `gacha-tracker:v2:reader` **already exists** (`saved !== null`), lines 59–70 run:
     ```ts
     const next = routeReaderContent(refreshAutomaticClocks(
       reconcileLegacy(parsed.data, readLegacy(storage), at),
       at,
     ));
     ```
     The `games` parameter (and `mint`) are **completely unused** on this branch!
4. Every settings and navigation surface in the v2 redesign derives the set of available games from `state.accounts`:
   - `src/client/components/redesign/SettingsLayout.tsx:48-52`: `Object.values(state.accounts).filter((a) => !a.retiredAt).map((a) => a.game)`
   - `src/client/components/redesign/GameSettings.tsx:68`: `Object.values(state.accounts).map((a) => a.game)`
   - `src/client/components/redesign/AppearancePage.tsx` (game ordering & colours)
   - `src/client/state/reader/updates.ts` (`trackedGames(state)`)
5. Why `miliastra` worked on 2026-11-01 while `silverpalace` did not on 2026-12-14:
   - `miliastra` had a bespoke migration inside `routeReaderContent` (`src/client/state/reader/contentRouting.ts:75-83, 167-171`) that synthesized `account:miliastra-...` from Genshin accounts and appended `"miliastra"` to `knownGames` and `hiddenGames`.
   - `silverpalace` is the first standalone `GameId` added since the v2 store shipped on 2026-10-18.

### Required fix

Write a pure helper (e.g. `adoptReaderGames(state: ReaderState, games: readonly LaneId[], at: string, mint: () => AccountId): ReaderState`) and run it:
1. Inside `initializeReader` (`src/client/state/reader/store.ts`) on the `saved !== null` path before writing back changed state.
2. When `refreshFeed` (`src/client/ReaderApp.tsx:520`) receives an updated feed whose games are not yet in `state.accounts` (via a reducer action or store helper), so clicking `"Check for new data"` in an already-open tab also adopts a newly shipped game without needing a page reload.

Behavioural invariants for `adoptReaderGames`:
- **Idempotent / reference-preserving:** If every `game` in `games` already has at least one account in `state.accounts` (including retired accounts? Wait: if a user had multiple servers and retired one, another active one exists; if all accounts for a built-in game were somehow retired, check `Object.values(state.accounts).some(a => a.game === game)` so we never resurrect or duplicate an account that already exists!) AND `knownGames` already lists `game`, return `state` unchanged (`next === state`) so `initializeReader` performs no redundant `localStorage` write.
- **Arrives switched off for onboarded readers (PRD F8 / `AGENTS.md` line 1255):**
  - Baseline `known`: `Array.isArray(state.prefs.knownGames) ? state.prefs.knownGames : [...new Set(Object.values(state.accounts).map(a => a.game))]`.
  - Any `game` in `games` (excluding reader-created `mygame:*`) missing from `known` is appended to `prefs.knownGames`.
  - If `restorePrefsValue(state.prefs).onboarded === true`, it is also appended to `prefs.hiddenGames` so it arrives switched off under `Settings → Other games` (`"Not followed"`).
  - If `onboarded === false` (pre-onboarding state), do not hide it prematurely before `SetupWizard` runs.
- **Seeded `Account` shape:**
  - Region: `restorePrefsValue(state.prefs).region`.
  - Seed `routines` the same way `migrateLegacy` (`src/client/state/reader/migration.ts:113-145`) does — including `routinesFor(game)` and `dailies:${game}` (when `game !== "miliastra"` and `GameId.safeParse(game).success`) — and `state.data[id] = emptyAccountData()`, with `passTrackingMigrated: true` and `legacyPassVisibility: false`.
  - That way, when the reader opens `Settings → Other games → Silver Palace` and clicks `Follow game` (`GameSettings.tsx:120-146`), both events and `Today's dailies` work immediately without missing `dailies:silverpalace`.
- **Discoverability check in `SettingsLayout.tsx`:**
  - Note that `SettingsLayout.tsx:167-171` truncates `Other games` to `others.slice(0, 3)` behind `"Show N more games"`. Check whether a reader with >3 unfollowed games sees `"Show N more games"` clearly, and mention `Settings → Other games` when reporting the fix.

---

## Problem 2 — `#settings/sources` (`DataSourcesPage.tsx`) shows duplicate bare hostnames, raw `api.php` links, and hides active event counts

### Evidence & root cause

1. **Duplicate hostnames:**
   In `src/client/components/redesign/DataSourcesPage.tsx:162-164`:
   ```tsx
   {sources.filter((x) => x.game === game).length > 1 && (
     <p className="source-name">{siteFor(s.url).name}</p>
   )}
   ```
   `siteFor(s.url).name` (`src/client/components/Colophon.tsx:134-141`) returns only the host (`"zenless-zone-zero.fandom.com"`, `"infinity-nikki.fandom.com"`, `"Game8"`).
   - For ZZZ (`zzz-game8-events`, `zzz-fandom-events`, `zzz-fandom-city-fund`), `#settings/sources` renders `Game8`, then `zenless-zone-zero.fandom.com`, then `zenless-zone-zero.fandom.com` again with nothing distinguishing the Event wiki page from the New Eridu City Fund battle-pass page.
   - For Silver Palace (`silverpalace-game8-events`, `silverpalace-game8-banners`), it renders `Game8` twice (`Event schedule` vs `Banner schedule`).
   - For Infinity Nikki (`nikki-fandom-events`, `nikki-fandom-mira-journey`), it renders `infinity-nikki.fandom.com` twice.

2. **Raw `api.php` JSON links on `"Check source page"`:**
   Both `DataSourcesPage.tsx:176` and `GameSettings.tsx:230` link directly to `s.url`. For all 9 Fandom sources (`.../api.php?action=parse&page=Event&prop=text&formatversion=2&format=json`), clicking `"Check source page"` sends a human reader to a raw JSON API payload instead of `https://<wiki>.fandom.com/wiki/<page>`.
   - A small pure helper `humanSourceUrl(url: string): string` can detect `/api.php` with `action=parse` and `page=<Title>` and return `new URL(`/wiki/${encodeURIComponent(page).replace(/%2F/g, "/")}`, url).toString()`, leaving all non-API URLs untouched!

3. **Why it looked like "perhaps the new parsed results arent added":**
   - `DataSourcesPage.tsx` does not print how many events a source contributed.
   - Even subtler: in `scripts/build-feed.ts:103`, `eventCount` on `SourceHealth` is `events.length` **as returned by `adapter.parse`**.
     - `fandom.ts` filters out ended rows during `parse` (`if (lastMs < nowMs) continue`), so `nikki-fandom-events` has `eventCount: 0, parsedCount: 10`.
     - `game8.ts` does **not** filter out ended rows during `parse` (it parses whatever sits under `Ongoing`/`Upcoming` headings, and the client moves ended rows to Archive via `r.clock.ended`). Consequently, on live `events.v1.json`, `zzz-game8-events` reports `eventCount: 10, parsedCount: 10` and `contentChangedAt: "2026-12-14T15:20:18Z"` (because Game8's outer ad/script shell changed bytes!), even though all 10 of its rows ended on or before `2026-12-01`!
     - Meanwhile, `zzz-fandom-city-fund` contributes 1 battle-pass row (`New Eridu City Fund`), which `ReaderApp.tsx:587` routes to `Routines → Cycles` rather than the Checklist.
   - Showing both:
     1. The source's role alongside its site name (e.g. `zenless-zone-zero.fandom.com · Event schedule` vs `zenless-zone-zero.fandom.com · Battle pass schedule`, sharing the role helper with `GameSettings.tsx:234-238`), and
     2. A concise count line on each source entry (computed against `feed.events` or `SourceHealth` so the reader can see e.g. `5 live or upcoming events`, `1 battle pass cycle`, or `0 current events (10 ended on source page)`)
     makes `#settings/sources` self-explanatory at a glance.

---

## Problem 3 — ZZZ shows 5 events and no descriptions (`summary: null`)

### Verified facts across all ZZZ sources on 2026-12-14

1. **`zzz-game8-events` (`https://game8.co/games/Zenless-Zone-Zero/archives/457176`):**
   - Top widget `<div class="full_calendar" data-id="59"></div>` fetches `https://game8.co/api/calendars/59.json` client-side, which returns HTTP `403` (`{"header":{"code":403,"message":"指定された操作の権限がありません"}}`) to direct non-browser requests (`AGENTS.md` § Scraping conduct forbids header/session spoofing to bypass a 403).
   - Static HTML tables below (`Ongoing` and `Upcoming`) still hold 10 Version 3.3 rows whose latest end was `2026-12-01`.

2. **`zzz-fandom-events` (`zenless-zone-zero.fandom.com/wiki/Event` via `api.php`):**
   - `Current` table has 8 rows (`Event | Duration | Type(s)`, no description column):
     - 5 closed-range rows published: `Myriad Endgame` (ends 2027-01-31), `Annihilation Simulacrum` (ends 2027-01-13), `All-New Program` (ends 2027-01-12), `Lost in a Theatrical Dream` (ends 2027-01-12), `The Final Callback` (ends 2027-01-12).
     - 3 open-ended `– TBA` rows currently skipped because `fandom.ts:815` calls `parseFullRange` only:
       - `ChaPanda × Zenless Zone Zero` (`September 26, 2025 – TBA`, `Collaboration`)
       - `Battle Trial: Tidal Wave` (`March 24, 2026 – TBA`, `In-Game`)
       - `Zenless Zone Zero x Honkai: Star Rail` (`December 02, 2026 – TBA`, `Collaboration`)
   - `Upcoming` table is currently empty.
   - All 5 published rows have `summary: null` because the `Event | Duration | Type(s)` table has no description column (`fandom.ts:856`).

3. **Game8's ZZZ Banners page (`https://game8.co/games/Zenless-Zone-Zero/archives/435687`) — verified working out-of-the-box:**
   - Permitted by `game8.co/robots.txt`, HTTP `200` to `DEFAULT_USER_AGENT`.
   - `game8Parser.parse` already parses `ZZZ Current Banners` and `ZZZ Upcoming Banners` cleanly (while ignoring `ZZZ Banner History` and permanent `Standard`/`Bangboo` sections), yielding 4 dated banners:
     - `Sunbringer Debut Banner - Burning Night Into Day` (`banner`, `2026-12-02` → `2027-01-12`)
     - `Robin Debut Banner - Radiant Timbre` (`banner`, `2026-12-02` → `2027-01-12`)
     - `Kafka Debut Banner - Final Act's Nocturne` (`banner`, `2027-01-01` → `2027-01-21`)
     - `Alice Rerun Banner - Sworn to Noble Courage` (`rerun`, `2027-01-01` → `2027-01-12`)
   - Note: `Rate-Up Agents` is the second row in each banner's 2-row `th/td` table (`Duration` / `Rate-Up Agents`), so `game8.ts` could optionally use `Rate-Up Agents` as `summary` if `summaryAfter` is null (or read the paragraph right below each banner table, which describes the featured S-Rank and A-Rank agents!).

4. **Game8's ZZZ Version 3.4 hub (`https://game8.co/games/Zenless-Zone-Zero/archives/633149`):**
   - Has `H2: 3.4 Events → H3: All Upcoming 3.4 Events` with a 16-row `Events | Event Description` table containing 1-sentence descriptions for 15 Version 3.4 events, **but zero dates**, and its archive URL is specific to Version 3.4 (not a permanent canonical schedule URL).

5. **Fandom per-event articles (durable source for descriptions + exact end times):**
   - The repo *already* has a bounded Fandom article-lead cache and fetcher (`scripts/refresh-articles.ts`, `src/ingest/articleStore.ts`, `src/ingest/articleEnds.ts`) for `genshin-fandom-events` (`AGENTS.md` § Scraping conduct: lead section `section=0` only, active rows only, 6h floor, `RobotsCache`, 2s host spacing).
   - Every `zzz-fandom-events` row already carries its individual Fandom article URL in `event.sourceUrl` (e.g. `https://zenless-zone-zero.fandom.com/wiki/Lost_in_a_Theatrical_Dream`).
   - Extending the bounded lead-section fetcher to `zzz-fandom-events` (and optionally extracting a clean first lead paragraph `summary` when an event's `summary === null`, for both ZZZ and Genshin Fandom events, plus stated infobox end times!) solves missing descriptions cleanly without per-patch URLs or scraping violations.

### Decisions to confirm with the owner before implementing Problem 3

1. Should we register `zzz-game8-banners` (`https://game8.co/games/Zenless-Zone-Zero/archives/435687`) so ZZZ's current and upcoming limited Agent banners appear alongside its events?
2. Should we extend the bounded Fandom article-lead fetcher (`scripts/refresh-articles.ts`) to `zzz-fandom-events` to populate event descriptions (and stated end times where present), and should open-ended `December 02, 2026 – TBA` rows on Fandom's `Current` table be included (`endsAt: null`) or kept excluded so long-running `TBA` modes like `Battle Trial: Tidal Wave` don't clutter the list?
