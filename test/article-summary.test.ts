import { expect, test } from "bun:test";
import {
  applyArticleSummaries,
  articleTitle,
  parseArticleEnd,
  parseArticleSummary,
} from "../src/ingest/articleEnds.ts";
import { ARTICLE_DIRS, ArticleStore } from "../src/ingest/articleStore.ts";
import type { GachaEvent } from "../src/shared/schema.ts";

const genshin = await Bun.file("fixtures/genshin/articles/hour-of-ruin-2026-12-05.html").text();
const zzz = await Bun.file("fixtures/zzz/articles/lost-in-a-theatrical-dream-2026-12-14.html").text();

test("Genshin's in-game description is read from its description box", () => {
  expect(parseArticleSummary(genshin)).toBe(
    'The will of death fades into the wind and snow, while celestial radiance descends upon the earth. Civilization, memory, emotion... all derive their worth solely from "existence." The world\'s "reset" draws near, and none can halt the march of time, unless...',
  );
});

test("ZZZ's in-game description is read from its description box", () => {
  expect(parseArticleSummary(zzz)).toBe(
    'A "celebrity" no one knows, seemingly from the vast cosmos... A "script" with an ending long since written, vanishing without a trace, like a dream.',
  );
});

test("an article with no description box gives none, never the 'is an Event in Version' line", async () => {
  const stripped = zzz.replace(/<div class=\\"description standard-border\\"[\s\S]*?<\/div><\/div>/, "");
  expect(stripped).not.toBe(zzz);
  expect(parseArticleSummary(stripped)).toBeNull();
  expect(parseArticleSummary("not json")).toBeNull();
  // The same Genshin article before its editors added the box.
  expect(parseArticleSummary(await Bun.file("fixtures/genshin/articles/hour-of-ruin-2026-11-07.html").text())).toBeNull();
});

test("ZZZ's day-first infobox end is read as server time", () => {
  const end = parseArticleEnd(zzz)!;
  expect(end.day).toBe("2027-01-12");
  // The article's own countdowns: Asia 19:59:59 UTC on the 11th, Europe 02:59:59, America 08:59:59.
  expect(end.regionEnds).toEqual({
    asia: "2027-01-11T19:59:00.000Z",
    europe: "2027-01-12T02:59:00.000Z",
    america: "2027-01-12T08:59:00.000Z",
  });
});

test("article titles come from any Fandom wiki's /wiki/ URL", () => {
  expect(articleTitle("https://zenless-zone-zero.fandom.com/wiki/All-New_Program/2026-12-02")).toBe(
    "All-New_Program/2026-12-02",
  );
  expect(articleTitle("https://zenless-zone-zero.fandom.com/api.php?action=parse&page=Event")).toBeNull();
  expect(articleTitle("https://game8.co/wiki/Hour_of_Ruin")).toBeNull();
});

const row = (over: Partial<GachaEvent>): GachaEvent => ({
  id: "zzz:lost-in-a-theatrical-dream:2026-12-02",
  game: "zzz",
  title: "Lost in a Theatrical Dream",
  type: "other",
  summary: null,
  startsAt: "2026-12-02T00:00:00.000Z",
  startPrecision: "day",
  endsAt: "2027-01-12T00:00:00.000Z",
  endPrecision: "day",
  regionScoped: false,
  regionEnds: null,
  sourceUrl: "https://zenless-zone-zero.fandom.com/wiki/Lost_in_a_Theatrical_Dream",
  sourceId: "zzz-fandom-events",
  status: "published",
  confidence: 0.9,
  extractionMethod: "parser",
  version: 1,
  firstSeenAt: "2026-12-14T00:00:00.000Z",
  updatedAt: "2026-12-14T00:00:00.000Z",
  ...over,
});

test("a description fills a row that has none, through a merged id too, and never replaces one", () => {
  const listed = [row({})];
  const summaries = new Map([["Lost_in_a_Theatrical_Dream", "From the article."]]);
  expect(applyArticleSummaries([row({})], listed, summaries)[0]!.summary).toBe("From the article.");
  const fused = row({ id: "zzz:other:2026-12-02", mergedIds: ["zzz:lost-in-a-theatrical-dream:2026-12-02"], sourceUrl: "https://game8.co/x" });
  expect(applyArticleSummaries([fused], listed, summaries)[0]!.summary).toBe("From the article.");
  expect(applyArticleSummaries([row({ summary: "Game8's." })], listed, summaries)[0]!.summary).toBe("Game8's.");
});

test("each article source keeps its own directory, and Genshin's stays where it was", () => {
  expect(ARTICLE_DIRS["genshin-fandom-events"]).toBe("genshin-fandom");
  expect(ARTICLE_DIRS["zzz-fandom-events"]).toBe("zzz-fandom");
  expect(new ArticleStore("/tmp/x").dir).toBe("/tmp/x/articles/genshin-fandom");
  expect(new ArticleStore("/tmp/x", "zzz-fandom").dir).toBe("/tmp/x/articles/zzz-fandom");
});

test("a link inside the description leaves no gap before punctuation", () => {
  const body = JSON.stringify({
    parse: { text: '<div class="description-content">Upon returning to <a href="/wiki/Fontaine">Fontaine</a>, you run into<br />two old friends.</div>' },
  });
  expect(parseArticleSummary(body)).toBe("Upon returning to Fontaine, you run into two old friends.");
});

test("an end printed in UTC+8 is the one instant GMT+8 is", async () => {
  const body = await Bun.file("fixtures/zzz/articles/annihilation-simulacrum-2026-12-14.html").text();
  // The article's countdowns read 22:00 UTC on 12 January in every region.
  expect(parseArticleEnd(body)).toEqual({ day: "2027-01-13", endsAt: "2027-01-12T22:00:00.000Z", regionEnds: null });
});
