import { expect, test } from "bun:test";
import { parseServerTimeEndRange } from "../src/ingest/dates.ts";
import { ADAPTERS } from "../src/ingest/adapters/index.ts";

test("a range ending on a server-time clock keeps the clock as a wall time", () => {
  expect(parseServerTimeEndRange("Dec. 14, 2026 - Jan. 04, 2027, 11:59 AM (Server Time)")).toEqual({
    start: { iso: "2026-12-14T00:00:00.000Z", precision: "day" },
    endWall: { year: 2027, month: 1, day: 4, hour: 11, minute: 59 },
    endWallIso: "2027-01-04T11:59:00.000Z",
  });
  expect(parseServerTimeEndRange("Dec. 14, 2026 - Jan. 04, 2027, 11:59 PM (Server Time)")?.endWall.hour).toBe(23);
  expect(parseServerTimeEndRange("Dec. 14, 2026 - Jan. 04, 2027, 12:00 AM (Server Time)")?.endWall.hour).toBe(0);
  expect(parseServerTimeEndRange("Dec. 14, 2026 - Jan. 04, 2027")).toBeNull();
  expect(parseServerTimeEndRange("Dec. 14, 2026 - Jan. 04, 2027, 11:59 AM")).toBeNull();
});

test("Silver Palace's banners end at 11:59 on each region's server clock (owner's EU timer agrees)", async () => {
  const banners = ADAPTERS.find((a) => a.id === "silverpalace-game8-banners")!;
  const html = await Bun.file("fixtures/silverpalace/game8-banners-2026-12-14.html").text();
  const ant = banners
    .parse(html, { now: "2026-12-14T00:00:00.000Z", sourceUrl: banners.url, sourceId: banners.id, game: "silverpalace" })
    .find((e) => e.title === "The Ant's Revenge")!;
  // Read on the EU server at 20:25 UTC on 2026-12-14 as 20d 14h left: 10:25–11:25 UTC on 4 January.
  expect(ant.regionEnds).toEqual({
    asia: "2027-01-04T03:59:00.000Z",
    europe: "2027-01-04T10:59:00.000Z",
    america: "2027-01-04T16:59:00.000Z",
  });
  expect(ant.endsAt).toBe("2027-01-04T03:59:00.000Z");
  expect(ant.endPrecision).toBe("exact");
  expect(ant.regionScoped).toBe(true);
  expect(ant.id).toBe("silverpalace:the-ants-revenge:2026-12-14");
});
