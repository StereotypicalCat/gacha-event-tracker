# Handoff — 2026-12-14 (Post-deploy Silver Palace, ZZZ events/descriptions, and `#settings/sources`)

> **Status: done.** Everything in §§ 4–5 was implemented later on 2026-12-14 with the owner's
> answers to the open questions (see `TODO.md` and the spec's status line). Kept as the record of
> the investigation.

> Primary root copy: [`handoff.md`](../../handoff.md) (requested at repository root by the owner on 2026-12-14).
> Full technical spec for the open fixes: [`docs/superpowers/specs/2026-12-14-post-deploy-fixes-design.md`](../superpowers/specs/2026-12-14-post-deploy-fixes-design.md).

Date: 2026-12-14. Repository: `/home/user/gacha-event-tracker` (`main`, last pushed commit `824c2ac2`).

Read `AGENTS.md`, `handoff.md` (at the repository root), `docs/superpowers/specs/2026-12-14-post-deploy-fixes-design.md`, and `TODO.md` before making any changes.

## Summary of state at handoff

1. **Already live on `origin/main` (`a4e56f93..824c2ac2`) and deployed to `https://gacha-event-tracker.lucaswinther.info/`:**
   - Bun 1.4 + dependency updates (`a4e56f93`).
   - Pruned retired Genshin `CODE_CHECKS` (`c030d1df`).
   - Fixed the HSR New Year date-inversion typo crash that had blocked `refresh.yml` since 2026-11-24, added `GachaEvent.parse` per-adapter validation, added `zzz-fandom-events`, marked `nikki-fandom-events` as `lapsed` (`192b15d1`, `29c27f3d`).
   - Fixed Umamusume `Past Redeem Codes` subsection skipping + linked Cygames Webstore (`bc664a3c`).
   - Added Silver Palace (`silverpalace`) game metadata, Game8 events (`649867`), banners (`648087`), redeem codes (`642430`), and Elementa Games gift URL (`2e488878`).
   - Added `'to'` date ranges and three Game8 table sub-shapes: HSR `Aptitude Showcase`, CZN `<Subject> Duration` character trials, and Endfield's dated 1.7 image grid including `Combat Drills` (`4b4c718a`), plus documented Game8's `api/calendars/<id>.json` HTTP 403 restriction (`d494983f`).
   - Gitea Actions `refresh.yml` ran automatically (`e5a742e3`, `3cb43c97`) and committed live snapshots for all new sources; live `/data/events.v1.json` (`generatedAt: "2026-12-14T15:22:42.739Z"`) serves 196 events across 21 games and 40 current codes.

2. **Four post-deploy observations from the owner on live, all root-caused and ready for implementation:**
   - **Silver Palace missing for existing v2 readers:** `initializeReader` (`src/client/state/reader/store.ts:59-71`) ignores its `games` argument whenever `gacha-tracker:v2:reader` already exists in `localStorage`, never calling `adoptNewLanes` or seeding a default `Account` in `state.accounts` for newly shipped `GameId`s. Because `SettingsLayout.tsx` and `GameSettings.tsx` list games from `state.accounts`, existing v2 users never see Silver Palace even under `Settings → Other games`.
   - **`zenless-zone-zero.fandom.com` listed twice on `#settings/sources`:** `DataSourcesPage.tsx:162-164` prints only `siteFor(s.url).name` (the bare hostname), so `zzz-fandom-events` (`page=Event`) and `zzz-fandom-city-fund` (`page=New_Eridu_City_Fund`) render two identical `zenless-zone-zero.fandom.com` labels (and link `"Check source page"` to raw `api.php?...&format=json`), with no active-event or battle-pass count shown.
   - **Why it looked like new parsed results weren't added on `#settings/sources`:** `DataSourcesPage.tsx` does not display `eventCount`, `zzz-fandom-city-fund`'s 1 event is routed to `Routines → Cycles`, and `zzz-game8-events` reports `"Source check succeeded; the held schedule is recent"` because Game8's outer HTML shell changes every fetch even though all 10 of its ZZZ table rows ended on 2026-12-01.
   - **Only 5 ZZZ events, and no descriptions (`summary: null`):** Fandom's `zenless-zone-zero.fandom.com/wiki/Event` `Current` table currently lists 5 closed-range events + 3 open-ended `– TBA` rows (dropped by `parseFullRange`) and has no description column (`Event | Duration | Type(s)`). Meanwhile, Game8's `archives/457176` only updated its HTTP-403 `api/calendars/59.json` widget. Two concrete expansions were verified:
     1. Game8's ZZZ Banners page (`https://game8.co/games/Zenless-Zone-Zero/archives/435687`) parses out-of-the-box with `game8Parser` to 4 current/upcoming Version 3.4 banners (`Sunbringer`, `Robin`, `Kafka`, `Alice Rerun`).
     2. Bounded Fandom article lead-section fetches (extending `scripts/refresh-articles.ts` / `src/ingest/articleStore.ts`, which already runs for `genshin-fandom-events`) can extract descriptions (and any infobox end times) from each ZZZ/Genshin Fandom event's linked `/wiki/<Event>` article.

See `handoff.md` and `docs/superpowers/specs/2026-12-14-post-deploy-fixes-design.md` for full file-by-file details and next steps.
