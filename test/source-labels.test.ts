import { expect, test } from "bun:test";
import {
  humanSourceUrl,
  sourceCountLine,
  sourceLabel,
  sourceRole,
} from "../src/client/state/sourceLabels.ts";
import type { SourceHealth } from "../src/shared/feed.ts";

const health = (over: Partial<SourceHealth>): SourceHealth => ({
  sourceId: "zzz-fandom-events",
  game: "zzz",
  url: "https://zenless-zone-zero.fandom.com/api.php?action=parse&page=Event&prop=text&formatversion=2&format=json",
  lastSuccessAt: null,
  lastConfirmedAt: null,
  contentChangedAt: null,
  eventCount: 5,
  parsedCount: 5,
  statesNoEvents: false,
  ...over,
});

test("each source's role comes from what its schedule lists", () => {
  expect(sourceRole("silverpalace-game8-banners")).toBe("Banner schedule");
  expect(sourceRole("zzz-fandom-city-fund")).toBe("Battle pass schedule");
  expect(sourceRole("hsr-fandom-nameless-honor")).toBe("Battle pass schedule");
  expect(sourceRole("nikki-fandom-mira-journey")).toBe("Battle pass schedule");
  expect(sourceRole("zzz-fandom-events")).toBe("Event schedule");
  expect(sourceRole("uma-game8-events")).toBe("Event schedule");
});

test("two sources on one site read differently", () => {
  expect(sourceLabel(health({}))).toBe("zenless-zone-zero.fandom.com · Event schedule");
  expect(
    sourceLabel(health({ sourceId: "zzz-fandom-city-fund", url: "https://zenless-zone-zero.fandom.com/api.php?action=parse&page=New_Eridu_City_Fund&format=json" })),
  ).toBe("zenless-zone-zero.fandom.com · Battle pass schedule");
  expect(sourceLabel(health({ sourceId: "silverpalace-game8-banners", url: "https://game8.co/games/x/archives/1" }))).toBe("Game8 · Banner schedule");
});

test("a MediaWiki API address opens the wiki article a person can read", () => {
  expect(humanSourceUrl(health({}).url)).toBe("https://zenless-zone-zero.fandom.com/wiki/Event");
  expect(
    humanSourceUrl("https://zenless-zone-zero.fandom.com/api.php?action=parse&page=New_Eridu_City_Fund&format=json"),
  ).toBe("https://zenless-zone-zero.fandom.com/wiki/New_Eridu_City_Fund");
  expect(
    humanSourceUrl("https://genshin-impact.fandom.com/api.php?action=parse&page=Test_Run/2026-12-02&format=json"),
  ).toBe("https://genshin-impact.fandom.com/wiki/Test_Run/2026-12-02");
  expect(humanSourceUrl("https://game8.co/games/x/archives/1")).toBe("https://game8.co/games/x/archives/1");
  expect(humanSourceUrl("https://x.fandom.com/api.php?action=query")).toBe("https://x.fandom.com/api.php?action=query");
  expect(humanSourceUrl("not a url")).toBe("not a url");
});

test("the count line says what the source holds now, including a page whose rows all ended", () => {
  expect(sourceCountLine(health({}))).toBe("5 current or upcoming events");
  expect(sourceCountLine(health({ eventCount: 1 }))).toBe("1 current or upcoming event");
  expect(sourceCountLine(health({ sourceId: "zzz-fandom-city-fund", eventCount: 1 }))).toBe("1 current or upcoming pass");
  expect(sourceCountLine(health({ sourceId: "silverpalace-game8-banners", eventCount: 5 }))).toBe("5 current or upcoming banners");
  expect(sourceCountLine(health({ eventCount: 0, parsedCount: 10 }))).toBe(
    "No current events — all 10 on the page have ended",
  );
  expect(sourceCountLine(health({ eventCount: 0, parsedCount: 0, statesNoEvents: true }))).toBe(
    "The page lists no current events",
  );
  expect(sourceCountLine(health({ eventCount: 0, parsedCount: null }))).toBe("No current events");
});
