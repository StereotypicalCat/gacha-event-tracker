import { expect, test } from "bun:test";
import {
  applyConfirmedEnds,
  CONFIRMED_ENDS,
  ConfirmedEndSchema,
  type ConfirmedEnd,
} from "../src/ingest/confirmedEnds.ts";
import type { GachaEvent } from "../src/shared/schema.ts";

const row = (over: Partial<GachaEvent> = {}): GachaEvent => ({
  id: "silverpalace:burned-to-cinders:2026-12-14",
  game: "silverpalace",
  title: "Burned to Cinders",
  type: "story",
  summary: null,
  startsAt: "2026-12-14T00:00:00.000Z",
  startPrecision: "day",
  endsAt: "2027-01-24T00:00:00.000Z",
  endPrecision: "day",
  regionScoped: false,
  regionEnds: null,
  sourceUrl: "https://game8.co/games/Silver-Palace/archives/649867",
  sourceId: "silverpalace-game8-events",
  status: "published",
  confidence: 0.85,
  extractionMethod: "parser",
  version: 1,
  firstSeenAt: "2026-12-14T00:00:00.000Z",
  updatedAt: "2026-12-14T00:00:00.000Z",
  ...over,
});

const fix: ConfirmedEnd = {
  id: "silverpalace:burned-to-cinders:2026-12-14",
  sourceDay: "2027-01-24",
  endsAt: "2027-01-24T21:59:59.000Z",
  source: "https://game8.co/games/Silver-Palace/archives/649867",
  confirmed: "2026-12-14",
  note: "test",
};

test("every hand-kept end parses, names a unique event, and is confirmed in game", () => {
  for (const c of CONFIRMED_ENDS) expect(ConfirmedEndSchema.safeParse(c).success).toBe(true);
  expect(new Set(CONFIRMED_ENDS.map((c) => c.id)).size).toBe(CONFIRMED_ENDS.length);
});

test("a confirmed end replaces the day placeholder with the instant, one for every region", () => {
  const [out] = applyConfirmedEnds([row()], [fix], () => {});
  expect(out!.endsAt).toBe("2027-01-24T21:59:59.000Z");
  expect(out!.endPrecision).toBe("exact");
  expect(out!.regionScoped).toBe(false);
  expect(out!.regionEnds).toBeNull();
  // Identity is a reader's localStorage key, and never moves.
  expect([out!.id, out!.startsAt]).toEqual([row().id, row().startsAt]);
});

test("it also lands through an id the merge folded in", () => {
  const fused = row({ id: "silverpalace:other:2026-12-14", mergedIds: [fix.id] });
  expect(applyConfirmedEnds([fused], [fix], () => {})[0]!.endsAt).toBe(fix.endsAt);
});

test("once the source moves its date or states a time, the correction stands down and says so", () => {
  const warnings: string[] = [];
  const moved = row({ endsAt: "2027-01-31T00:00:00.000Z" });
  const timed = row({ endsAt: "2027-01-24T15:00:00.000Z", endPrecision: "exact" });
  expect(applyConfirmedEnds([moved, timed], [fix], (w) => warnings.push(w))).toEqual([moved, timed]);
  expect(warnings).toHaveLength(2);
  expect(warnings[0]).toContain("Burned to Cinders");
});

test("Silver Palace's launch window closes 2027/01/25 05:59:59 UTC+8, per the in-game notice", () => {
  const ids = CONFIRMED_ENDS.filter((c) => c.endsAt === "2027-01-24T21:59:59.000Z").map((c) => c.id);
  expect(ids).toEqual([
    "silverpalace:burned-to-cinders:2026-12-14",
    "silverpalace:the-resurrection-mystery:2026-12-14",
    "silverpalace:starlight-gleaning:2026-12-14",
  ]);
});
