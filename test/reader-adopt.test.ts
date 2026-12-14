import { expect, test } from "bun:test";
import { MemoryStorage } from "./helpers/reader.ts";
import { adoptReaderGames, feedGames, gamesToAdopt } from "../src/client/state/reader/adopt.ts";
import { migrateLegacy } from "../src/client/state/reader/migration.ts";
import { createReaderStore, initializeReader } from "../src/client/state/reader/store.ts";
import { READER_KEYS, type ReaderState } from "../src/client/state/reader/schema.ts";

const at = "2026-12-14T12:00:00.000Z";

/** A reader who finished setup before Silver Palace existed. */
function onboarded(): ReaderState {
  let n = 0;
  const state = migrateLegacy(
    { "gacha-tracker:v1:prefs": JSON.stringify({ onboarded: true, region: "europe" }) },
    ["genshin", "zzz"],
    at,
    () => `account:old${++n}`,
  );
  state.prefs.knownGames = ["genshin", "zzz"];
  state.prefs.hiddenGames = ["zzz"];
  return state;
}

test("a game added after the save was made gets an account and arrives switched off", () => {
  const before = onboarded();
  const next = adoptReaderGames(before, ["genshin", "zzz", "silverpalace"], () => "account:new");
  const account = next.accounts["account:new"]!;
  expect(account.game).toBe("silverpalace");
  expect(account.region).toBe("europe");
  expect(account.intent).toEqual({ events: false, dailies: false, weeklyMonthly: false, cycles: false });
  expect(account.routines["dailies:silverpalace"]).toEqual({ followed: false, checklist: false, timeline: false });
  expect(account.passTrackingMigrated).toBe(true);
  expect(next.data["account:new"]).toBeDefined();
  expect(next.prefs.knownGames).toEqual(["genshin", "zzz", "silverpalace"]);
  expect(next.prefs.hiddenGames).toEqual(["zzz", "silverpalace"]);
  // The reader's own choices are untouched.
  expect(next.accounts["account:old1"]).toEqual(before.accounts["account:old1"]!);
});

test("nothing new returns the same state, so start-up writes nothing", () => {
  const before = onboarded();
  expect(adoptReaderGames(before, ["genshin", "zzz"], () => "account:x")).toBe(before);
  expect(adoptReaderGames(before, [], () => "account:x")).toBe(before);
});

test("a retired account still counts: adopting never resurrects or duplicates a game", () => {
  const before = onboarded();
  before.accounts["account:old1"]!.retiredAt = at;
  const next = adoptReaderGames(before, ["genshin", "zzz"], () => "account:x");
  expect(next).toBe(before);
});

test("miliastra and reader-made lanes are left to their own paths", () => {
  const before = onboarded();
  expect(
    adoptReaderGames(before, ["genshin", "zzz", "miliastra", "mygame:abc"], () => "account:x"),
  ).toBe(before);
});

test("a game the reader already knows but has no account for gets one without being re-hidden", () => {
  const before = onboarded();
  before.prefs.knownGames = ["genshin", "zzz", "silverpalace"];
  const next = adoptReaderGames(before, ["silverpalace"], () => "account:new");
  expect(next.accounts["account:new"]!.game).toBe("silverpalace");
  expect(next.prefs.hiddenGames).toEqual(["zzz"]);
});

test("unrecorded knownGames are seeded from the accounts on screen, and only the new game is hidden", () => {
  const before = onboarded();
  delete before.prefs.knownGames;
  const next = adoptReaderGames(before, ["genshin", "silverpalace"], () => "account:new");
  expect(next.prefs.knownGames).toEqual(["genshin", "zzz", "silverpalace"]);
  expect(next.prefs.hiddenGames).toEqual(["zzz", "silverpalace"]);
});

test("before setup has run, a new game is offered rather than hidden", () => {
  const before = onboarded();
  before.prefs.onboarded = false;
  const next = adoptReaderGames(before, ["silverpalace"], () => "account:new");
  expect(next.prefs.hiddenGames).toEqual(["zzz"]);
  expect(next.accounts["account:new"]!.intent.events).toBe(true);
});

test("initializeReader adopts new games for an existing v2 save and writes it back", () => {
  const storage = new MemoryStorage();
  storage.setItem(READER_KEYS.reader, JSON.stringify(onboarded()));
  const opened = initializeReader(storage, ["genshin", "zzz", "silverpalace"], at, () => "account:new");
  expect(opened.ok).toBe(true);
  if (!opened.ok) return;
  expect(Object.values(opened.state.accounts).map((a) => a.game)).toContain("silverpalace");
  const saved = JSON.parse(storage.getItem(READER_KEYS.reader)!) as ReaderState;
  expect(saved.accounts["account:new"]?.game).toBe("silverpalace");
  expect(saved.prefs.hiddenGames).toContain("silverpalace");
});

test("gamesToAdopt names only built-in games with no account yet", () => {
  expect(gamesToAdopt(onboarded(), ["genshin", "silverpalace", "miliastra", "mygame:x", "silverpalace"])).toEqual(["silverpalace"]);
});

test("an open tab adopts a game a refreshed feed brought, through the store", async () => {
  const storage = new MemoryStorage();
  const initial = onboarded();
  storage.setItem(READER_KEYS.reader, JSON.stringify(initial));
  const store = createReaderStore(storage, initial);
  expect(
    await store.dispatch({ type: "adopt", games: ["silverpalace"], ids: ["account:sp"], at, opId: "adopt-1" }),
  ).toEqual({ ok: true });
  expect(store.getSnapshot().accounts["account:sp"]?.game).toBe("silverpalace");
  expect(store.getSnapshot().prefs.hiddenGames).toContain("silverpalace");
});

test("feedGames lists every lane a feed names, once, plus miliastra", () => {
  expect(
    feedGames({ sources: [{ game: "zzz" }, { game: "silverpalace" }], events: [{ game: "zzz" }, { game: "genshin" }] }),
  ).toEqual(["zzz", "silverpalace", "genshin", "miliastra"]);
});
