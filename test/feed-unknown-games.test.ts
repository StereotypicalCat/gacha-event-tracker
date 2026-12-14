import { describe, expect, test } from "bun:test";
import { EventFeed, dropUnknownGames } from "../src/shared/feed.ts";
import { CodesFeedSchema } from "../src/shared/codes.ts";

/**
 * A bundle older than the feed it is handed.
 *
 * The service worker serves the shell cache-first and installs a new one
 * quietly, so after a deploy that adds a game, an open tab keeps the old
 * bundle — whose GameId enum does not list the game — while the feed it
 * fetches is the new one. One unknown game in one row then failed the whole
 * feed, and the reader saw "Event Clock could not open" instead of the
 * twenty-one games their bundle does know (2026-12-14, Where Winds Meet).
 *
 * The rows for a game this bundle has never heard of are dropped; anything
 * else that fails the schema still refuses the feed.
 */
const feed = (game: string) => ({
  schemaVersion: 1,
  generatedAt: "2026-12-14T12:00:00.000Z",
  events: [
    {
      id: "genshin:a:2026-12-01",
      game: "genshin",
      title: "Known",
      type: "story",
      summary: null,
      startPrecision: "day",
      regionEnds: null,
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: null,
      endPrecision: "unknown",
      regionScoped: false,
      sourceUrl: "https://example.org/a",
      sourceId: "genshin-x",
      status: "published",
      confidence: 0.85,
      extractionMethod: "parser",
      version: 1,
      firstSeenAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
    {
      id: `${game}:b:2026-12-01`,
      game,
      title: "From a game added after this bundle",
      type: "story",
      summary: null,
      startPrecision: "day",
      regionEnds: null,
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: null,
      endPrecision: "unknown",
      regionScoped: false,
      sourceUrl: "https://example.org/b",
      sourceId: "new-x",
      status: "published",
      confidence: 0.85,
      extractionMethod: "parser",
      version: 1,
      firstSeenAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
  ],
  sources: [
    { sourceId: "genshin-x", game: "genshin", url: "https://example.org/a", lastSuccessAt: null, eventCount: 1 },
    { sourceId: "new-x", game, url: "https://example.org/b", lastSuccessAt: null, eventCount: 1 },
  ],
});

describe("a feed naming a game this bundle does not know", () => {
  test("keeps the known games and drops the unknown one's rows", () => {
    const parsed = EventFeed.safeParse(dropUnknownGames(feed("a-game-from-the-future")));

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.events.map((e) => e.game)).toEqual(["genshin"]);
    expect(parsed.data.sources.map((s) => s.game)).toEqual(["genshin"]);
  });

  test("drops the unknown game's codes too", () => {
    const codes = {
      schemaVersion: 1,
      codes: [
        { id: "1", game: "genshin", code: "A", reward: null, expiresAt: null, firstObservedAt: "2026-12-01T00:00:00.000Z", sourceUrl: "https://example.org/c" },
        { id: "2", game: "a-game-from-the-future", code: "B", reward: null, expiresAt: null, firstObservedAt: "2026-12-01T00:00:00.000Z", sourceUrl: "https://example.org/c" },
      ],
      sources: [],
    };
    const parsed = CodesFeedSchema.safeParse(dropUnknownGames(codes));

    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.codes.map((c) => c.code)).toEqual(["A"]);
  });

  test("still refuses a row that is malformed for a known game", () => {
    const bad = feed("genshin");
    (bad.events[1] as Record<string, unknown>).startsAt = "not a date";
    expect(EventFeed.safeParse(dropUnknownGames(bad)).success).toBe(false);
  });

  test("passes anything that is not a feed object through untouched", () => {
    expect(dropUnknownGames(null)).toBe(null);
    expect(dropUnknownGames("x")).toBe("x");
  });
});
