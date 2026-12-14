import { describe, expect, test } from "bun:test";
import { parseYearlessMonthDayRange } from "../src/ingest/dates.ts";
import { game8Parser } from "../src/ingest/parsers/game8.ts";

const NOW = "2026-12-14T12:00:00.000Z";
const days = (r: ReturnType<typeof parseYearlessMonthDayRange>) =>
  r && [r.start.iso.slice(0, 10), r.end.iso.slice(0, 10)];

describe("parseYearlessMonthDayRange — the year nearest the page's date (owner, 2026-12-14)", () => {
  test("a range crossing New Year ends in the next year", () => {
    expect(days(parseYearlessMonthDayRange("December 18 - January 1", NOW))).toEqual(["2026-12-18", "2027-01-01"]);
  });
  test("a range that just ended keeps this year rather than jumping to next", () => {
    expect(days(parseYearlessMonthDayRange("November 13 - December 10", NOW))).toEqual(["2026-11-13", "2026-12-10"]);
  });
  test("a range starting soon after New Year takes next year", () => {
    expect(days(parseYearlessMonthDayRange("January 5 - January 20", NOW))).toEqual(["2027-01-05", "2027-01-20"]);
  });
  test("trailing prose is ignored", () => {
    expect(days(parseYearlessMonthDayRange("December 10 - January 14 Defeat Normal and Challenge bosses", NOW))).toEqual(["2026-12-10", "2027-01-14"]);
  });
  test("a stale row never flips to a far-future year, which would re-mint its ID", () => {
    // Half a year after it ended, "next November" is nearer — but an ongoing
    // list does not hold things starting months ahead.
    expect(days(parseYearlessMonthDayRange("November 13 - January 14", "2027-07-01T00:00:00.000Z"))).toEqual(["2026-11-13", "2027-01-14"]);
  });
  test("a stated year is not this reader's business", () => {
    expect(parseYearlessMonthDayRange("October 29 - November 14, 2026", NOW)).toBeNull();
  });
  test("a span over 120 days is refused rather than guessed", () => {
    expect(parseYearlessMonthDayRange("January 1 - June 30", NOW)).toBeNull();
  });
  test("nonsense months and days are refused", () => {
    expect(parseYearlessMonthDayRange("Smarch 3 - January 1", NOW)).toBeNull();
    expect(parseYearlessMonthDayRange("February 30 - March 2", NOW)).toBeNull();
  });
});

const PAGE = `<html><body>
<h2>Where Winds Meet Current Season and Events</h2>
<h3>Ongoing Season: Ever Aflame</h3>
<table><tr><th>Season</th><th>Details</th></tr>
<tr><td>Season 5: Ever Aflame</td><td><b>Season Duration</b>: October 15, 2026 – January 7, 2027<hr> Season 5 accompanied the Version 1.9 update with new challenges.</td></tr></table>
<h3>List of Ongoing Events</h3>
<table><tr><th>Event</th><th>Details</th></tr>
<tr><td>Skiff to Jiangnan</td><td><b>Event Duration</b>: December 18 - January 1<hr> Log in for 7 days to receive various rewards such as Lingering Melody.</td></tr>
<tr><td>Swallow's Offer</td><td><b>Event Duration</b>: November 13 - December 10<hr> Log in daily to claim rewards from the swallow messenger.</td></tr></table>
<h2>Where Winds Meet Previous Seasons and Events</h2>
<h3>List of All Previous Seasons</h3>
<table><tr><th>Season</th><th>Details</th></tr>
<tr><td>Season 4: Forged Ahead</td><td><b>Season Duration</b>: July 23, 2026 – October 15, 2026<hr> Season 4 accompanied an update.</td></tr></table>
<h3>List of All Previous Events</h3>
<table><tr><th>Event</th><th>Details</th></tr>
<tr><td>Spirit of the Grove</td><td><b>Event Duration</b>: October 29 - November 14, 2026<hr> Strange book thefts have occurred.</td></tr></table>
</body></html>`;

const ctx = { now: NOW, sourceUrl: "https://game8.co/games/Where-Winds-Meet/archives/568663", sourceId: "wwm-game8-events", game: "wwm" as const };

describe("Game8 `Event Duration:` details cells", () => {
  test("without the opt-in, year-less rows yield nothing, as before; the dated season still reads", () => {
    expect(game8Parser.parse(PAGE, ctx).map((e) => e.title)).toEqual(["Season 5: Ever Aflame"]);
  });

  test("with the opt-in, ongoing rows are dated near the page and carry their blurb", () => {
    const events = game8Parser.parse(PAGE, { ...ctx, yearlessNear: true });
    expect(events.map((e) => [e.title, e.startsAt.slice(0, 10), e.endsAt?.slice(0, 10), e.summary])).toEqual([
      ["Season 5: Ever Aflame", "2026-10-15", "2027-01-07", "Season 5 accompanied the Version 1.9 update with new challenges."],
      ["Swallow's Offer", "2026-11-13", "2026-12-10", "Log in daily to claim rewards from the swallow messenger."],
      ["Skiff to Jiangnan", "2026-12-18", "2027-01-01", "Log in for 7 days to receive various rewards such as Lingering Melody."],
    ]);
  });
});
