import { isCustomGameId, type LaneId } from "../../../shared/custom.ts";
import { GameId } from "../../../shared/schema.ts";
import { routinesFor } from "../../../shared/routines.ts";
import { shownFor } from "../../../shared/perGame.ts";
import { resetHourFor, serverOffsetUtc } from "../../../shared/time.ts";
import { choreRule, restorePrefsValue, routineRule } from "../usePrefs.ts";
import { passFamiliesForGame } from "./contentRouting.ts";
import {
  emptyAccountData,
  type Account,
  type AccountId,
  type ReaderState,
} from "./schema.ts";

/** Every lane a feed carries, plus `miliastra`, which no source names. */
export function feedGames(feed: {
  sources: readonly { game: string }[];
  events: readonly { game: string }[];
}): LaneId[] {
  return [
    ...new Set([
      ...feed.sources.map((s) => s.game),
      ...feed.events.map((e) => e.game),
      "miliastra",
    ]),
  ];
}

/** Built-in games in `games` that no account of this reader belongs to. */
export function gamesToAdopt(
  state: ReaderState,
  games: readonly LaneId[],
): LaneId[] {
  const have = new Set(Object.values(state.accounts).map((a) => a.game));
  return [...new Set(games)].filter(
    (g) =>
      g !== "miliastra" &&
      !isCustomGameId(g) &&
      GameId.safeParse(g).success &&
      !have.has(g),
  );
}

/**
 * Give a saved reader an account for every built-in game the feed now carries.
 *
 * Every settings surface lists games from `state.accounts`, and only
 * `migrateLegacy` used to create them — once, on the first visit. So a game we
 * added after a reader's save existed (Silver Palace, 2026-12-14) had no
 * account, and appeared nowhere: not under Your games, not under Other games,
 * and so could never be followed.
 *
 * A game we add arrives switched off for a reader who has finished setup (PRD
 * F8, `adoptNewLanes`): it is recorded in `knownGames`, hidden, and its account
 * tracks nothing, so "Follow game" starts it with its events — the same path a
 * hidden game has always taken. Before setup it is simply offered, because the
 * wizard decides what is hidden.
 *
 * A game with any account, retired or not, is the reader's already and is never
 * touched. `miliastra` has its own routing (`routeReaderContent`), and lanes the
 * reader invented are theirs to create. Returns `state` itself when nothing is
 * new, so start-up writes nothing.
 */
export function adoptReaderGames(
  state: ReaderState,
  games: readonly LaneId[],
  mint: () => AccountId,
): ReaderState {
  const fresh = gamesToAdopt(state, games);
  if (fresh.length === 0) return state;
  const have = new Set(Object.values(state.accounts).map((a) => a.game));

  const prefs = restorePrefsValue(state.prefs);
  const known = Array.isArray(state.prefs.knownGames)
    ? (state.prefs.knownGames as string[])
    : [...have];
  const unknown = fresh.filter((g) => !known.includes(g));
  const hiddenNow = Array.isArray(state.prefs.hiddenGames)
    ? (state.prefs.hiddenGames as string[])
    : [];
  const hidden = prefs.onboarded
    ? [...new Set([...hiddenNow, ...unknown])]
    : hiddenNow;

  const accounts = { ...state.accounts };
  const data = { ...state.data };
  for (const game of fresh) {
    const id = mint();
    if (accounts[id]) throw new Error("Duplicate minted account identity");
    const off = hidden.includes(game);
    const routineOn = !off && shownFor(routineRule(prefs), game);
    const chore = !off && shownFor(choreRule(prefs), game);
    const routines: Account["routines"] = {};
    for (const r of routinesFor(game)) {
      const followed =
        routineOn &&
        !(prefs.routinesHidden ?? []).includes(r.id) &&
        !(r.pulls === "standard" && !prefs.standardPulls);
      routines[r.id] = { followed, checklist: followed, timeline: followed };
    }
    routines[`dailies:${game}`] = { followed: chore, checklist: chore, timeline: chore };
    for (const key of passFamiliesForGame(game))
      routines[key] = { followed: routineOn, checklist: routineOn, timeline: routineOn };
    accounts[id] = {
      id,
      game,
      passTrackingMigrated: true,
      legacyPassVisibility: false,
      region: prefs.region,
      intent: { events: !off, dailies: chore, weeklyMonthly: routineOn, cycles: routineOn },
      routines,
      clocks: [
        {
          id: "initial",
          effectiveAt: "1970-01-01T00:00:00.000Z",
          region: prefs.region,
          reset: null,
          automaticBase: {
            offsetUtc: serverOffsetUtc(prefs.region, game),
            hour: resetHourFor(prefs.region, game),
            minute: 0,
          },
        },
      ],
    };
    data[id] = emptyAccountData();
  }
  return {
    ...state,
    accounts,
    data,
    prefs: {
      ...state.prefs,
      knownGames: [...known, ...unknown],
      hiddenGames: hidden,
    },
  };
}
