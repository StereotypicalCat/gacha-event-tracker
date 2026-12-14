import type { CustomGames, LaneId } from "./custom.ts";
import type { GameId, Region } from "./schema.ts";

export interface GameMeta {
  id: GameId;
  name: string;
  /** Short label for narrow lanes and chips. */
  short: string;
  /**
   * Hue identity. This axis encodes *which game* only — urgency is a separate
   * axis (see time.ts). Keeping them orthogonal is what lets a glance answer
   * "whose event is this?" and "how long have I got?" at the same time.
   */
  hue: string;
  /** Who makes it. Credited in the colophon, derived rather than hardcoded. */
  studio: string;
  /**
   * What the game's standing daily chore actually consists of, in the terms
   * the game itself uses. Deliberately the routine every player recognises —
   * this is a reminder, not a guide, and a wrong specific would be worse than
   * no hint at all.
   */
  dailyTasks: string;
  /**
   * Server clock offsets that differ from the regional default, per region.
   *
   * Not every game runs one server per region. Where a game serves two of our
   * regions off a single machine, the reader's region is still the right
   * question — it just gets a different answer for that game than
   * `REGION_RESET_UTC_OFFSET` gives.
   *
   * Deliberately a sparse override rather than a full table: listing only the
   * regions that actually differ keeps the diff to the fact that changed, and
   * a region absent here keeps the default answer it has always had.
   *
   * This feeds `dayKey`, which is a **localStorage key**. Adding or changing an
   * entry re-labels the game-day some already-logged ticks fall in, for readers
   * in that region only — see `src/shared/daily.ts` § shift and
   * docs/DATA-MODEL.md.
   */
  resetOffsets?: Partial<Record<Region, number>> | undefined;
  /**
   * The hour of the server's own day this game rolls over on, per region, where
   * it is not `RESET_HOUR_LOCAL` (04:00).
   *
   * Most gacha servers reset at 04:00 local. Reverse: 1999 resets at 05:00, and
   * the difference is not cosmetic: `resetOffsets` alone cannot express it,
   * because bending a game's stated server offset to land the right instant
   * would put every other reader of that offset an hour out.
   *
   * Per region for the same reason `resetOffsets` is: a game's servers need not
   * agree on the hour either. Girls' Frontline 2's Asia server rolls at 05:00
   * UTC+8 while its global server rolls at 21:00 UTC-8, and one number per game
   * would have to lie about one of them. A region absent here takes 04:00.
   *
   * Like `resetOffsets` this feeds `dayKey`, which is a **localStorage key**, so
   * the same warning applies — changing it for a game that already has readers
   * re-labels the game-day their logged ticks fall in. Absent means 04:00, which
   * is why adding this field moved no existing game.
   */
  resetHourLocal?: Partial<Record<Region, number>> | undefined;
}

export const GAMES: Record<GameId, GameMeta> = {
  miliastra: { id: "miliastra", name: "Miliastra Wonderland", short: "Miliastra", hue: "#9C83D6", studio: "HoYoverse", dailyTasks: "" },
  // EU reset at 04:00 UTC+1 confirmed in game by the owner on 2026-10-16: the
  // Trounce Domains menu reads "every Monday 4AM GMT+1".
  genshin: { id: "genshin", name: "Genshin Impact", short: "Genshin", hue: "#4EA8DE" , studio: "HoYoverse", dailyTasks: "Commissions, resin" },
  // EU reset at 04:00 UTC+1 (05:00 CEST) confirmed in game by the owner on
  // 2026-10-14: at 03:49 CEST on a Wednesday a period read 5d 1h left.
  hsr: { id: "hsr", name: "Honkai: Star Rail", short: "Star Rail", hue: "#7B8CFF" , studio: "HoYoverse", dailyTasks: "Daily training, Trailblaze Power" },
  zzz: { id: "zzz", name: "Zenless Zone Zero", short: "ZZZ", hue: "#F2A03D" , studio: "HoYoverse", dailyTasks: "Daily missions, battery" },
  wuwa: { id: "wuwa", name: "Wuthering Waves", short: "Wuwa", hue: "#3DD6A0" , studio: "Kuro Games", dailyTasks: "Daily activity, waveplate" },
  // Arknights runs a single Global (EN) server for all three of our regions on
  // a fixed UTC-7, so every region gets the same override rather than the
  // regional default. Evidenced by the source rather than assumed: every ending
  // event on arknights.wiki.gg carries an exact end of 10:59:59Z, which is
  // 03:59:59 at UTC-7 — one second before a 04:00 reset. Without this a
  // European reader's Arknights day would roll at 03:00 UTC while the game
  // rolls at 11:00, ticking the wrong box for eight hours.
  arknights: { id: "arknights", name: "Arknights", short: "Arknights", hue: "#9AA3B8" , studio: "Hypergryph", dailyTasks: "Daily missions, sanity", resetOffsets: { asia: -7, america: -7, europe: -7 } },
  // Endfield has two server groups, not three: Europe is served off the same
  // machine as the Americas, on a fixed UTC-5. So a European player's day rolls
  // at 09:00 UTC — 11:00 in Copenhagen in summer, 10:00 in winter — six hours
  // after the HoYo/Kuro pattern above. Asia has its own server and is unchanged,
  // and `america` already resolves to -5, so Europe is the only real override.
  // Confirmed in game by the owner on 2026-10-14: at 03:42 CEST on a Wednesday
  // the EU weekly reset read 5d 7h, i.e. Monday between 10:42 and 11:42 CEST.
  endfield: { id: "endfield", name: "Arknights: Endfield", short: "Endfield", hue: "#E8635A" , studio: "Hypergryph", dailyTasks: "Daily missions", resetOffsets: { europe: -5 } },
  // Neverness to Everness resets at 05:00 server time, not 04:00, on all three
  // servers, and its America server runs UTC-4 rather than the regional UTC-5,
  // per Game-Time-Master (github.com/cicerakes/Game-Time-Master). The 05:00 hour
  // is corroborated by neverness.gg and vpesports; the America offset is the one
  // guides disagree on, and Game-Time-Master's is the one taken.
  // Europe is UTC+2, not Game-Time-Master's UTC+1 — the game itself, read by the
  // owner on 2026-10-16: a weekly timer and the Tycoon Incentive Fund's both ran
  // out at 03:00 UTC, the second on 26 Oct, after the clocks change, and Realm of
  // Greed says "resets every Monday at 5:00". Only 05:00 at a fixed UTC+2 fits all
  // three.
  nte: { id: "nte", name: "Neverness to Everness", short: "NTE", hue: "#C77DFF" , studio: "Hotta Studio", dailyTasks: "Daily tasks", resetOffsets: { america: -4, europe: 2 }, resetHourLocal: { asia: 5, america: 5, europe: 5 } },
  // Infinity Nikki resets at 04:00 server time on three servers, and two of them
  // are not on the regional default: America runs UTC-7 and Europe UTC+2, per
  // Game-Time-Master (github.com/cicerakes/Game-Time-Master). The Fandom wiki's
  // Daily Wishes page agrees, and America's is fixed rather than Pacific — the
  // December 2024 maintenance was still announced in UTC-7.
  nikki: { id: "nikki", name: "Infinity Nikki", short: "Nikki", hue: "#F27BB0" , studio: "Infold Games", dailyTasks: "Daily tasks, Vital Energy", resetOffsets: { america: -7, europe: 2 } },
  // The English and Japanese versions of P5X share one server whose day rolls
  // at 20:00 UTC, per Game-Time-Master (github.com/cicerakes/Game-Time-Master).
  // Its CN, KR and TW servers are separate games to us, so every region we
  // model gets the shared server's clock. The source is Game8 prose with no
  // clock of its own, so the zone is taken as Game-Time-Master states it.
  p5x: { id: "p5x", name: "Persona 5: The Phantom X", short: "P5X", hue: "#D62246" , studio: "Perfect World", dailyTasks: "Daily missions, stamina", resetOffsets: { asia: 0, america: 0, europe: 0 }, resetHourLocal: { asia: 20, america: 20, europe: 20 } },
  // Reverse: 1999 rolls its day at **05:00**, not 04:00, on two servers: Global
  // on a fixed UTC-5 for America and Europe, and Asia on UTC+8. The Global half
  // comes from the source: all 154 rows on the wiki's event list state
  // `(UTC-5)`, and every one of them starts at 05:00 and ends at 04:59 — an
  // event ending one minute before the reset that the next one begins on. The
  // Asia server is Game-Time-Master's (github.com/cicerakes/Game-Time-Master);
  // the wiki only ever describes Global.
  r1999: { id: "r1999", name: "Reverse: 1999", short: "R1999", hue: "#C9A227" , studio: "Bluepoch", dailyTasks: "Daily missions", resetOffsets: { america: -5, europe: -5 }, resetHourLocal: { asia: 5, america: 5, europe: 5 } },
  // Blue Archive Global runs one worldwide server that resets at 04:00 Japan
  // time — 19:00 UTC — per Game-Time-Master (github.com/cicerakes/Game-Time-Master),
  // and guides on Sportskeeda and Deltia's Gaming say the same in JST. The
  // offset is Japan's rather than UTC's so the day key reads as the server's
  // calendar date, which is what a bare `YYYY-MM-DD` on bluearchive.wiki names.
  ba: { id: "ba", name: "Blue Archive", short: "Blue Archive", hue: "#3FCBDD" , studio: "Nexon Games", dailyTasks: "Daily missions, AP", resetOffsets: { asia: 9, america: 9, europe: 9 } },
  // No `resetOffsets`, and this one is a gap in the field rather than a gap in
  // the evidence. The English server is a single worldwide machine on US
  // Pacific time — every duration on the wiki's `Event_List_(US)` says so — but
  // Pacific observes daylight saving, and the page itself alternates `PDT` and
  // `PST` across the year. `resetOffsets` is one fixed number per region, so
  // there is no honest value: -7 is wrong all winter and -8 all summer, and
  // either way it re-labels day keys twice a year for readers who have logged
  // ticks under the other one. A game whose server clock shifts needs a field
  // that can shift with it — see the note in AGENTS.md § Event IDs.
  fgo: { id: "fgo", name: "Fate/Grand Order", short: "FGO", hue: "#1D3A8F", studio: "Lasengle", dailyTasks: "Daily Quests, AP" },
  // hololive Dreams runs a single worldwide service on a Japanese clock that
  // rolls its day at **05:00**. The zone comes from the source: every boundary
  // on holodori.wiki is stated once, in `(JST)`, with no per-region column. The
  // hour is Game-Time-Master's (github.com/cicerakes/Game-Time-Master), and it
  // overrides an earlier reading of 04:00 off one mission ending at 3:59AM JST —
  // a single boundary that one mission chose, not the reset itself.
  holodori: { id: "holodori", name: "hololive Dreams", short: "holodori", hue: "#5FD3F3", studio: "QualiArts / COVER", dailyTasks: "Daily missions, stamina", resetOffsets: { asia: 9, america: 9, europe: 9 }, resetHourLocal: { asia: 5, america: 5, europe: 5 } },
  // Girls' Frontline 2 runs two servers our regions land on, and they disagree
  // on the hour as well as the offset: Haoplay Asia rolls at 05:00 UTC+8
  // (21:00 UTC) and Haoplay Global at 21:00 UTC-8 (05:00 UTC), per
  // Game-Time-Master (github.com/cicerakes/Game-Time-Master). Asia readers take
  // the Asia server; America and Europe take Global. This is the case that made
  // `resetHourLocal` per region. The IOP Wiki could not settle it on its own —
  // its EN boundaries land on three different clocks.
  gfl2: { id: "gfl2", name: "Girls' Frontline 2: Exilium", short: "GFL2", hue: "#A9C23F", studio: "Sunborn", dailyTasks: "Daily missions", resetOffsets: { america: -8, europe: -8 }, resetHourLocal: { asia: 5, america: 21, europe: 21 } },
  // Stella Sora runs one worldwide server on a fixed UTC-7 that rolls its day
  // at 13:00 — 20:00 UTC — per Game-Time-Master (github.com/cicerakes/Game-Time-Master).
  // That settles what the source alone could not: it prints `-07:00` on every
  // boundary, which read like US Pacific in summer (the Fate/Grand Order gap),
  // and never landed its boundaries on one local hour. Game-Time-Master lists
  // the zone as fixed (`Etc/GMT+7`), so one number holds all year.
  stellasora: { id: "stellasora", name: "Stella Sora", short: "Stella Sora", hue: "#2E9E9E", studio: "Yostar", dailyTasks: "Daily missions", resetOffsets: { asia: -7, america: -7, europe: -7 }, resetHourLocal: { asia: 13, america: 13, europe: 13 } },
  // Chaos Zero Nightmare runs one worldwide server whose day rolls at 18:00 UTC,
  // per Game-Time-Master (github.com/cicerakes/Game-Time-Master); GameWith's
  // guide states the same instant in UTC. The source is Game8 prose with no
  // clock of its own, so the zone is taken as Game-Time-Master states it.
  czn: { id: "czn", name: "Chaos Zero Nightmare", short: "CZN", hue: "#B84A9C", studio: "Smilegate", dailyTasks: "Daily missions", resetOffsets: { asia: 0, america: 0, europe: 0 }, resetHourLocal: { asia: 18, america: 18, europe: 18 } },
  // Nikke runs one worldwide server on a Japanese clock that rolls its day at
  // **05:00**, not 04:00 — and both halves come from the source rather than
  // from habit. Every schedule column on the wiki is headed `Start(UTC+9)` /
  // `End(UTC+9)`, and the rows themselves show the boundary: story events end
  // at 04:59:59 and the pickup banner replacing them starts at 05:00:00, one
  // second apart. That is the Reverse: 1999 evidence pattern exactly.
  //
  // Set in the same commit that ships the game, which costs nothing now and
  // could not be added later without re-labelling day keys readers had already
  // logged ticks under.
  nikke: { id: "nikke", name: "Goddess of Victory: Nikke", short: "Nikke", hue: "#E4572E", studio: "Shift Up", dailyTasks: "Daily missions, outpost", resetOffsets: { asia: 9, america: 9, europe: 9 }, resetHourLocal: { asia: 5, america: 5, europe: 5 } },
  // Umamusume Global runs one worldwide server whose day rolls at 15:00 UTC —
  // midnight in Japan — per Game-Time-Master (github.com/cicerakes/Game-Time-Master),
  // and guides state the same instant as 00:00 JST. Kept on UTC rather than JST
  // because the source's own column is headed `Availability (UTC)`: its bare
  // dates are UTC calendar days, and the day key has to name the same day the
  // source does, or a day-precision end resolves a day early.
  uma: { id: "uma", name: "Umamusume: Pretty Derby", short: "Umamusume", hue: "#6FBF44", studio: "Cygames", dailyTasks: "Daily races, missions", resetOffsets: { asia: 0, america: 0, europe: 0 }, resetHourLocal: { asia: 15, america: 15, europe: 15 } },
  // No `resetOffsets`, and the source is silent in the strongest sense: every
  // boundary Honkai Impact 3rd has here is a **week bucket**, and every one of
  // those states its time as `0:0:0` — a placeholder the grid needs to draw a
  // column, not a clock anyone published. There is no time of day on that page
  // to read a reset out of, and the schedule's own header calls the week
  // estimated. None is needed anyway: Game-Time-Master
  // (github.com/cicerakes/Game-Time-Master) puts its Americas, Asia and Europe
  // servers on exactly the regional default at 04:00.
  //
  // Note also that `GLB/SEA` is one label over one grid: the source draws no
  // per-region split, so there is nothing here that could evidence a server
  // map even if a clock appeared. See src/ingest/parsers/arustats.ts.
  hi3: { id: "hi3", name: "Honkai Impact 3rd", short: "Honkai 3rd", hue: "#8B5CF6", studio: "HoYoverse", dailyTasks: "Daily missions, stamina" },
  // PGR's Global server rolls its day at 05:00 UTC for every region, per
  // Game-Time-Master (github.com/cicerakes/Game-Time-Master). Karendar, the
  // source, states every Global time in UTC with no per-region columns, which
  // agrees with one server on a UTC clock.
  pgr: { id: "pgr", name: "Punishing: Gray Raven", short: "PGR", hue: "#CC292B", studio: "Kuro Games", dailyTasks: "Daily missions, serum", resetOffsets: { asia: 0, america: 0, europe: 0 }, resetHourLocal: { asia: 5, america: 5, europe: 5 } },
  // Silver Palace launched globally on 2026-12-14 with separate regional
  // servers (Asia, Americas, Europe, HK/MO/TW). Game8's banner schedule states
  // boundaries in `(Server Time)` rather than one global timezone, and launch
  // guides report a 04:00 server-time daily reset, so it takes the regional
  // 04:00 default. Europe confirmed in game by the owner, 2026-12-14: the Daily
  // Records timer read 6h 41m at 20:18 UTC (reset 03:00 UTC = 04:00 UTC+1),
  // and Weekly Quests roll on Monday at the same hour. Asia and America are
  // still the default, unverified.
  // Daily chores, read in game by the owner 2026-12-14: the Daily Agenda (up to
  // 100 points), Vitality (the energy spent on resource stages: capped at 240,
  // one point per 6 minutes, a full day from empty — 180 read "full in
  // 05:59:43", fresh after spending, which fits only 6), and Free Time,
  // a second energy capped at 300 that refills one point per 24 minutes, five
  // days from empty: 296 read "full in 1:35:09" and 202 read "38:56:35", and
  // only 24 minutes a point fits both. Nothing here models
  // energy caps; the label is the whole of it.
  silverpalace: { id: "silverpalace", name: "Silver Palace", short: "Silver", hue: "#A8C0E0", studio: "Silver Studio / Elementa Games", dailyTasks: "Daily Agenda, Vitality, Free Time" },
  // Where Winds Meet (NetEase) resets once worldwide at 21:00 UTC — 05:00 the
  // next day on UTC+8 — per every launch-era reset guide (Sportskeeda,
  // allthings.how, mein-mmo, read 2026-12-14); no per-region clocks. So every
  // region takes the UTC+8 server day rolling at 05:00, pending the owner's
  // in-game check (TODO.md).
  wwm: { id: "wwm", name: "Where Winds Meet", short: "WWM", hue: "#B08968", studio: "Everstone Studio / NetEase Games", dailyTasks: "Daily activities", resetOffsets: { asia: 8, america: 8, europe: 8 }, resetHourLocal: { asia: 5, america: 5, europe: 5 } },
};

export const GAME_LIST: GameMeta[] = Object.values(GAMES);

export function gameMeta(id: GameId): GameMeta {
  return GAMES[id];
}

/**
 * Meta for any lane, including one the reader invented (PRD F13).
 *
 * Pure, and total. Total matters: a lane id can outlive the game it names —
 * an import can carry an event whose game did not come with it, and a reader
 * can delete a game a stale render is still holding. Returning a neutral
 * placeholder keeps that a visible oddity rather than a blank screen, which is
 * the trade this codebase makes everywhere else in the client.
 */
export function metaFor(id: LaneId, custom: CustomGames): GameMeta {
  const tracked = GAMES[id as GameId];
  if (tracked !== undefined) return tracked;

  const own = custom[id];
  if (own !== undefined) {
    return {
      id: own.id as GameId,
      name: own.name,
      short: shortLabel(own.name),
      hue: own.hue,
      // Not credited in the colophon and contributing no standing chore: the
      // colophon lists the sources we fetch, and this game has none. See
      // docs/DATA-MODEL.md § Reader-authored key spaces.
      studio: "",
      dailyTasks: "",
    };
  }

  return {
    id: id as GameId,
    name: "Unknown game",
    short: "?",
    hue: "#9AA3B8",
    studio: "",
    dailyTasks: "",
  };
}

/** A name that still fits a narrow lane label or a chip. */
export function shortLabel(name: string): string {
  if (name.length <= 12) return name;
  const first = name.split(/\s+/)[0] ?? name;
  return first.length <= 12 ? first : `${name.slice(0, 11)}…`;
}
