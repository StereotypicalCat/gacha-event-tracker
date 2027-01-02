import { describe, expect, test } from "bun:test";
import { adapterById, parseGame } from "../../src/ingest/adapters/index.ts";
import type { Adapter } from "../../src/ingest/adapters/types.ts";
import { parseOrdinalDateTimeRange } from "../../src/ingest/dates.ts";
import { arknightsWikiParser } from "../../src/ingest/parsers/akwiki.ts";
import { blueArchiveWikiParser } from "../../src/ingest/parsers/bawiki.ts";
import { fandomParser, renderedHtml } from "../../src/ingest/parsers/fandom.ts";
import { game8Parser, inferType } from "../../src/ingest/parsers/game8.ts";
import { holodoriWikiParser } from "../../src/ingest/parsers/holodori.ts";
import { GachaEvent, type EventType } from "../../src/shared/schema.ts";

/**
 * Pinned clock. Parsers take `now` from context and never read it themselves,
 * so a fixture captured months ago still asserts byte-identical output.
 */
const NOW = "2026-08-14T00:00:00.000Z";

function adapter(id: string): Adapter {
  const found = adapterById(id);
  if (found === undefined) throw new Error(`no adapter '${id}'`);
  return found;
}

const genshinGame8 = adapter("genshin-game8-events");
const nteGame8 = adapter("nte-game8-events");

const CASES: Array<{ adapter: Adapter; fixture: string; now?: string }> = [
  { adapter: genshinGame8, fixture: "fixtures/genshin/game8-events-2026-08-14" },
  { adapter: nteGame8, fixture: "fixtures/nte/game8-events-2026-08-14" },
  { adapter: adapter("hsr-game8-events"), fixture: "fixtures/hsr/game8-events-2026-08-14" },
  { adapter: adapter("wuwa-game8-events"), fixture: "fixtures/wuwa/game8-events-2026-08-14" },
  { adapter: adapter("zzz-game8-events"), fixture: "fixtures/zzz/game8-events-2026-08-14" },
  { adapter: adapter("endfield-game8-events"), fixture: "fixtures/endfield/game8-events-2026-08-14" },
  // The same page a version later. 1.4's upcoming table held one dated row;
  // 1.5's holds nine, every one of them ending "- TBA". Both are pinned because
  // they are different shapes, not different data.
  { adapter: adapter("endfield-game8-events"), fixture: "fixtures/endfield/game8-events-2026-08-23" },
  { adapter: adapter("endfield-wikigg-events"), fixture: "fixtures/endfield/wikigg-events-2026-08-14" },
  { adapter: adapter("p5x-game8-events"), fixture: "fixtures/p5x/game8-events-2026-08-17" },
  { adapter: adapter("arknights-akwiki-events"), fixture: "fixtures/arknights/akwiki-events-2026-08-17" },
  // A `.html` fixture holding JSON, deliberately: this source is the MediaWiki
  // action API, and `snapshots/` names every stored body `<id>.html` whatever
  // its content type. The fixture is the bytes the fetcher would store.
  { adapter: adapter("r1999-fandom-events"), fixture: "fixtures/r1999/fandom-events-2026-08-17" },
  { adapter: adapter("ba-bawiki-events"), fixture: "fixtures/ba/bawiki-events-2026-08-17" },
  // The redesigned page (September 2026): replacing the per-version tabber
  // with a unified schedule table (#eventtable) showing JP and GL side-by-side.
  { adapter: adapter("ba-bawiki-events"), fixture: "fixtures/ba/bawiki-events-2026-09-17" },
  { adapter: adapter("fgo-fandom-events"), fixture: "fixtures/fgo/fandom-events-2026-08-18" },
  { adapter: adapter("holodori-holodoriwiki-events"), fixture: "fixtures/holodori/holodoriwiki-events-2026-08-18" },
  { adapter: adapter("gfl2-iopwiki-events"), fixture: "fixtures/gfl2/iopwiki-events-2026-08-19" },
  { adapter: adapter("stellasora-stellasorawiki-events"), fixture: "fixtures/stellasora/stellasorawiki-events-2026-08-19" },
  { adapter: adapter("czn-game8-events"), fixture: "fixtures/czn/game8-events-2026-08-19" },
  { adapter: adapter("uma-game8-events"), fixture: "fixtures/uma/game8-events-2026-08-19" },
  { adapter: adapter("nikke-fandom-events"), fixture: "fixtures/nikke/fandom-events-2026-08-19" },
  // Genshin's Fandom wiki — the fifth Fandom template, and the first Genshin
  // source a scheduled refresh can actually fetch. Its one 336-day row is the
  // reason the duration guard below reads 365 rather than 180.
  { adapter: adapter("genshin-fandom-events"), fixture: "fixtures/genshin/fandom-events-2026-09-12" },
  { adapter: adapter("nikki-fandom-events"), fixture: "fixtures/nikki/fandom-events-2026-08-19" },
  // The same page a week later, listing nothing: 2.7's events had ended and 2.8
  // was not up yet, so both tables read "There are no Events in this category."
  // Pinned because an empty answer is a shape too — it is what the detector
  // used to read as a redesign.
  { adapter: adapter("nikki-fandom-events"), fixture: "fixtures/nikki/fandom-events-2026-09-03" },
  // Honkai Impact 3rd. Every boundary in this expected file is a week-bucket
  // edge the source labels `ESTIMATED WEEK`, not an announced date — see
  // src/ingest/parsers/arustats.ts and docs/SOURCES.md § 14.
  { adapter: adapter("hi3-arustats-events"), fixture: "fixtures/hi3/arustats-events-2026-08-27" },
  // Punishing: Gray Raven (karendar.com). Exact UTC timestamps for the Global server.
  { adapter: adapter("pgr-karendar-events"), fixture: "fixtures/pgr/karendar-events-2026-09-12" },
  // Star Rail's Nameless Honor pass history (Fandom, `fandomtable` parser).
  // Pinned at the capture day, not NOW: the page is a history, so which rows
  // survive depends on the clock, and at capture exactly one does (4.6).
  { adapter: adapter("hsr-fandom-nameless-honor"), fixture: "fixtures/hsr/fandom-nameless-honor-2026-10-16", now: "2026-10-16T00:00:00.000Z" },
  // Infinity Nikki's Mira Journey, from the Version table.
  { adapter: adapter("nikki-fandom-mira-journey"), fixture: "fixtures/nikki/fandom-mira-journey-2026-10-16", now: "2026-10-16T00:00:00.000Z" },
  // ZZZ's New Eridu City Fund history (same reader).
  { adapter: adapter("zzz-fandom-city-fund"), fixture: "fixtures/zzz/fandom-city-fund-2026-10-16", now: "2026-10-16T00:00:00.000Z" },
  // ZZZ's Fandom Event schedule — adds live coverage when Game8's ZZZ table lags.
  { adapter: adapter("zzz-fandom-events"), fixture: "fixtures/zzz/fandom-events-2026-12-14", now: "2026-12-14T00:00:00.000Z" },
  // Silver Palace Game8 events and banners (`Events | Details` and `Banner | Details`).
  { adapter: adapter("silverpalace-game8-events"), fixture: "fixtures/silverpalace/game8-events-2026-12-14", now: "2026-12-14T00:00:00.000Z" },
  { adapter: adapter("silverpalace-game8-banners"), fixture: "fixtures/silverpalace/game8-banners-2026-12-14", now: "2026-12-14T00:00:00.000Z" },
  { adapter: adapter("wwm-game8-events"), fixture: "fixtures/wwm/game8-events-2026-12-14", now: "2026-12-14T00:00:00.000Z" },
  { adapter: adapter("zzz-game8-banners"), fixture: "fixtures/zzz/game8-banners-2026-12-14", now: "2026-12-14T00:00:00.000Z" },
  // Endfield's upgraded 2x2 dated image grid and CZN's per-character Duration rows.
  { adapter: adapter("endfield-game8-events"), fixture: "fixtures/endfield/game8-events-2026-12-14", now: "2026-12-14T00:00:00.000Z" },
  // wiki.gg the same day: the page the Game8 grid above is merged against.
  { adapter: adapter("endfield-wikigg-events"), fixture: "fixtures/endfield/wikigg-events-2026-12-14", now: "2026-12-14T00:00:00.000Z" },
  { adapter: adapter("czn-game8-events"), fixture: "fixtures/czn/game8-events-2026-12-14", now: "2026-12-14T00:00:00.000Z" },
];

async function runAdapter(adapter: Adapter, fixture: string, now: string = NOW) {
  const html = await Bun.file(`${fixture}.html`).text();
  return adapter.parse(html, {
    now,
    sourceUrl: adapter.url,
    sourceId: adapter.id,
    game: adapter.game,
  });
}

describe.each(CASES)("$adapter.id $fixture", ({ adapter, fixture, now }) => {
  test("matches the checked-in expected output", async () => {
    const events = await runAdapter(adapter, fixture, now);
    const expected = await Bun.file(`${fixture}.expected.json`).json();
    expect(events).toEqual(expected);
  });

  test("every event satisfies the schema", async () => {
    for (const event of await runAdapter(adapter, fixture, now)) {
      expect(() => GachaEvent.parse(event)).not.toThrow();
    }
  });

  test("is deterministic across runs", async () => {
    const a = await runAdapter(adapter, fixture, now);
    const b = await runAdapter(adapter, fixture, now);
    expect(a).toEqual(b);
  });

  test("never emits an end before its start", async () => {
    for (const e of await runAdapter(adapter, fixture, now)) {
      if (e.endsAt !== null) expect(e.endsAt > e.startsAt).toBe(true);
    }
  });

  test("no event runs longer than 365 days", async () => {
    // Patch cycles are ~6 weeks, so a long span is usually a misread year —
    // the failure mode most likely to reach a user as a confident wrong date.
    //
    // The ceiling is 365 and not 180 because a real event finally exceeded 180:
    // Genshin's anniversary 5-star selection runs 336 days
    // (2025-10-22 → 2026-09-23), correctly dated on its wiki, and its end is
    // the kind of deadline this app exists to show. 180 would have dropped it.
    //
    // 365 keeps the guard pointed at what it was built for. A misread year
    // lands the *end* twelve months out, so it shows up as span + ~365 — 405
    // days for a six-week event, still caught. What 365 newly admits is only
    // the genuinely year-long event, which is a shape this domain does have:
    // the same widening clears Fire Emblem Heroes' real seven-month
    // new-player banner (docs/SOURCES.md § 12b).
    for (const e of await runAdapter(adapter, fixture, now)) {
      if (e.endsAt === null) continue;
      const days =
        (Date.parse(e.endsAt) - Date.parse(e.startsAt)) / 86_400_000;
      expect(days).toBeLessThanOrEqual(365);
    }
  });

  test("event IDs are unique and stable in shape", async () => {
    const events = await runAdapter(adapter, fixture, now);
    const ids = events.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of events) {
      expect(e.id).toBe(
        `${e.game}:${e.id.split(":")[1]}:${e.startsAt.slice(0, 10)}`,
      );
    }
  });

  test("excludes permanent and past sections", async () => {
    const titles = (await runAdapter(adapter, fixture, now)).map((e) => e.title);
    // Permanent entries carry no dates; past entries ended before the fixture
    // date. Neither belongs on a "what's live / what's next" calendar.
    for (const t of titles) expect(t).not.toMatch(/permanent/i);
  });
});

describe("genshin fixture specifics", () => {
  test("yields the nine dated events on the page", async () => {
    const events = await runAdapter(
      genshinGame8,
      "fixtures/genshin/game8-events-2026-08-14",
    );
    expect(events).toHaveLength(9);

    const byTitle = new Map(events.map((e) => [e.title, e]));
    const mutual = byTitle.get("Mutual Aid in Bloom: Into the Frostlands");
    expect(mutual?.startsAt).toBe("2026-08-12T00:00:00.000Z");
    expect(mutual?.endsAt).toBe("2026-08-24T00:00:00.000Z");
    expect(mutual?.startPrecision).toBe("day");

    // Sourced from a one-cell "Availability Period" range rather than
    // Start/End rows — the other table shape on the same page.
    expect(byTitle.get("Frostfarer")?.endsAt).toBe(
      "2026-09-21T00:00:00.000Z",
    );
  });

  test("a leading Battle Pass label is not part of the name", async () => {
    // Fandom lists the same pass as plain `Frostfarer` and puts the category in
    // its Type(s) column. Keeping Game8's label minted a second ID for one
    // event, and the calendar showed every battle pass twice.
    const events = await runAdapter(
      genshinGame8,
      "fixtures/genshin/game8-events-2026-08-14",
    );
    expect(events.some((e) => /^battle pass/i.test(e.title))).toBe(false);
    expect(events.map((e) => e.id)).toContain("genshin:frostfarer:2026-08-12");
  });

  test("year-less summary rows produce no events", async () => {
    // The page's summary tables show "08/12 - 08/24" with no year. Those must
    // be skipped, not year-guessed — and they must not duplicate the detail
    // tables that carry the same events with real years.
    const events = await runAdapter(
      genshinGame8,
      "fixtures/genshin/game8-events-2026-08-14",
    );
    const dupes = events.filter(
      (e) => e.title === "Mutual Aid in Bloom: Into the Frostlands",
    );
    expect(dupes).toHaveLength(1);
  });
});

describe("nte fixture specifics", () => {
  test("yields current and upcoming events only", async () => {
    const events = await runAdapter(
      nteGame8,
      "fixtures/nte/game8-events-2026-08-14",
    );
    expect(events).toHaveLength(13); // 9 current + 4 upcoming

    const titles = events.map((e) => e.title);
    expect(titles).toContain("Market Opening Rehearsal"); // current
    expect(titles).toContain("Fons Rush"); // upcoming
    expect(titles).not.toContain("Login Gift"); // permanent
    expect(titles).not.toContain("Tiger Perks"); // previous
  });

  test("carries the summary column through", async () => {
    const events = await runAdapter(
      nteGame8,
      "fixtures/nte/game8-events-2026-08-14",
    );
    const circleGift = events.find((e) => e.title === "Circle Gift");
    expect(circleGift?.summary).toContain("Log in");
  });
});

describe("endfield fixture specifics", () => {
  const fixture = "fixtures/endfield/game8-events-2026-08-23";

  test("reads an upcoming version whose ends are unannounced", async () => {
    // Game8 published the whole 1.5 schedule as "Period: 09/02/2026 - TBA".
    // Nine rows; the ninth reads "Period: TBA" with no start at all, so it is
    // undatable and dropped rather than guessed.
    const events = await runAdapter(adapter("endfield-game8-events"), fixture);
    expect(events).toHaveLength(8);

    const signIn = events.find((e) => e.title === "Fletched Irontip Sign-In");
    expect(signIn?.startsAt).toBe("2026-09-02T00:00:00.000Z");
    expect(signIn?.endsAt).toBeNull();
    expect(events.map((e) => e.title)).not.toContain(
      "Ridgeline Flows of Autumn Sign-In",
    );
  });

  test("keeps the unannounced end out of the summary", async () => {
    // The range is structure, not prose. Left in, "- TBA" reaches the reader as
    // the opening words of every blurb on the page.
    const events = await runAdapter(adapter("endfield-game8-events"), fixture);
    expect(
      events.find((e) => e.title === "Fletched Irontip Sign-In")?.summary,
    ).toBe("Sign-in to get extra pulls for Typhoeus!");
    for (const e of events) expect(e.summary ?? "").not.toMatch(/\bTBA\b/i);
  });
});

describe("inferType", () => {
  const cases: Array<[string, EventType]> = [
    ["Overflowing Abundance Rerun", "rerun"],
    ["Stygian Onslaught", "challenge"],
    ["Character Test Runs", "challenge"],
    ["Gold Clash", "challenge"],
    ["Seize the Day Login Bonus", "login"],
    ["Epitome Invocation Banner", "banner"],
    ["Chaldea Boys Collection Summoning Campaign", "banner"],
    ["Mutual Aid in Bloom: Into the Frostlands", "other"],
  ];
  test.each(cases)("%s → %s", (title, expected) => {
    expect(inferType(title)).toBe(expected);
  });
});

describe("new source shapes", () => {
  test("zzz recovers events from rowspan Start/End rows", async () => {
    // The event name spans two rows, so a flat cell reader sees
    // [title, "Start", date] then ["End", date]. Losing the pairing would
    // silently halve the calendar.
    const events = await runAdapter(
      adapter("zzz-game8-events"),
      "fixtures/zzz/game8-events-2026-08-14",
    );
    const summer = events.find((e) => e.title === "Summer Waves Rolls In");
    expect(summer?.startsAt).toBe("2026-07-29T00:00:00.000Z");
    expect(summer?.endsAt).toBe("2026-09-07T00:00:00.000Z");
    expect(events.every((e) => e.endsAt !== null)).toBe(true);
  });

  test("hsr keeps events whose end is not announced", async () => {
    // "Jul. 24, 2026 - End of 4.6" has a real start and no knowable end.
    // Publishing it with a guessed end would be the worst possible outcome.
    const events = await runAdapter(
      adapter("hsr-game8-events"),
      "fixtures/hsr/game8-events-2026-08-14",
    );
    const open = events.filter((e) => e.endsAt === null);
    expect(open.length).toBeGreaterThan(0);
    for (const e of open) expect(e.endPrecision).toBe("unknown");
  });
});

describe("endfield", () => {
  test("reads MM/DD/YY ranges from a combined schedule cell", async () => {
    // This page hides its only dated events in an "Event | Schedule & Summary"
    // table, where one cell holds the label, the range and the blurb.
    const events = await runAdapter(
      adapter("endfield-game8-events"),
      "fixtures/endfield/game8-events-2026-08-14",
    );
    expect(events).toHaveLength(2);
    const rooted = events.find((e) => e.title === "The Rooted Realm");
    expect(rooted?.startsAt).toBe("2026-08-09T00:00:00.000Z");
    expect(rooted?.endsAt).toBe("2026-08-30T00:00:00.000Z");
    // The prose after the dates becomes the blurb, without the label.
    expect(rooted?.summary).not.toBeNull();
    expect(rooted?.summary).not.toMatch(/^Period:/);
  });
});

describe("game8 labelled Start/End cells (retired Infinity Nikki fixture)", () => {
  // The source is gone — that Game8 page stopped being updated in August 2025
  // and Infinity Nikki now comes from Fandom — but the fixture stays, because
  // it is the only page here carrying shape 6: a duration cell holding
  // "Start: January 24, 2025 End: Permanent" as two labelled halves split by a
  // <br>, which a tag-stripping reader sees as one run of text. Driven through
  // the parser directly, since there is no adapter to route it any more.
  const fixture = "fixtures/nikki/game8-events-2026-08-17";

  async function parse() {
    const html = await Bun.file(`${fixture}.html`).text();
    return game8Parser.parse(html, {
      now: NOW,
      sourceUrl: "https://game8.co/games/Infinity-Nikki/archives/487445",
      sourceId: "nikki-game8-events",
      game: "nikki",
    });
  }

  test("reads a labelled Start/End cell, and takes no end from 'Permanent'", async () => {
    const events = await parse();
    expect(events).toHaveLength(7); // every row of the current-events table

    const fiesta = events.find((e) => e.title === "Fireworks Fiesta");
    expect(fiesta?.startsAt).toBe("2025-01-24T00:00:00.000Z");
    // "Permanent" is not a date and does not become one.
    expect(fiesta?.endsAt).toBeNull();
    expect(fiesta?.endPrecision).toBe("unknown");

    const bubble = events.find((e) => e.title === "Bubble Season");
    expect(bubble?.startsAt).toBe("2025-04-28T00:00:00.000Z");
    expect(bubble?.endsAt).toBe("2025-06-12T00:00:00.000Z");
  });

  test("never presents the labelled cell's own text as a summary", async () => {
    // "End: Permanent" is structure, not a blurb. Leaving it in the summary
    // slot would show a reader a date the parser deliberately refused to use.
    for (const e of await parse()) expect(e.summary).toBeNull();
  });
});

describe("p5x", () => {
  const fixture = "fixtures/p5x/game8-events-2026-08-17";

  test("reads a range whose halves are separated by an <hr>", async () => {
    const events = await runAdapter(adapter("p5x-game8-events"), fixture);
    const beach = events.find((e) =>
      e.title.startsWith("Haunted Beach Shack Summer Event"),
    );
    expect(beach?.startsAt).toBe("2026-07-30T00:00:00.000Z");
    expect(beach?.endsAt).toBe("2026-08-13T00:00:00.000Z");
  });

  test("keeps the finished-events back catalogue off the calendar", async () => {
    // Fifty-odd past events sit in a table fenced off by nothing but an
    // <h4>Finished Events</h4> inside a collapsed accordion. A reader blind to
    // h4 sees one uninterrupted run of tables and publishes the lot.
    const events = await runAdapter(adapter("p5x-game8-events"), fixture);
    expect(events).toHaveLength(3);
    const titles = events.map((e) => e.title);
    expect(titles).not.toContain("Tycoon Season 1"); // finished
    expect(titles).not.toContain("New Year's Gifts"); // finished
  });

  test("skips a row whose duration states no date at all", async () => {
    // "Take Your Heart" ends 30 days after each player makes an account, so it
    // has no calendar date and no honest place on a calendar.
    const events = await runAdapter(adapter("p5x-game8-events"), fixture);
    expect(events.map((e) => e.title)).not.toContain("Take Your Heart");
  });

  test("takes no end from an ambiguous one, and does not show it as prose", async () => {
    // "June 25, 2026 July 16/30, 2026" names two candidate ends. Picking either
    // would be a guess, and echoing the leftover into the summary would dress
    // the same guess up as information.
    const events = await runAdapter(adapter("p5x-game8-events"), fixture);
    const login = events.find((e) => e.title === "Login Campaigns");
    expect(login?.startsAt).toBe("2026-06-25T00:00:00.000Z");
    expect(login?.endsAt).toBeNull();
    expect(login?.summary).toBeNull();
  });

  test("recovers the blurb from the event's own section", async () => {
    // The event is listed twice: once in a bare Event|Duration table, and again
    // under its own heading with a paragraph of prose. Deduping by ID must not
    // throw the prose away.
    const events = await runAdapter(adapter("p5x-game8-events"), fixture);
    const anniversary = events.find(
      (e) => e.title === "1st Anniversary Celebration",
    );
    expect(anniversary?.summary).toContain("first anniversary");
  });
});

describe("wuwa", () => {
  const fixture = "fixtures/wuwa/game8-events-2026-08-14";

  test("recovers each event's blurb from its own h4 section", async () => {
    // The listing table's second column holds unlock conditions, not prose. The
    // description lives further down, in a per-event section whose title is an
    // h4 and whose dates are labelled `Event Duration` — so both the section
    // reader and the range vocabulary have to admit it before the blurb the
    // page has always carried can reach a reader.
    const events = await runAdapter(adapter("wuwa-game8-events"), fixture);
    const shape = events.find((e) => e.title === "Shape of Yesterday");
    expect(shape?.summary).toContain("photos at specific locations");
    const jade = events.find((e) => e.title === "In Search of Lost Jade");
    expect(jade?.summary).toContain("web browser event");
  });

  test("the enclosing summary heading never becomes an event", async () => {
    // `3.5 Events Summary` heads the block; the h4s inside it name the events.
    // A reader that lets the h3 keep the title publishes the section as an
    // event and swallows every h4 below it.
    const events = await runAdapter(adapter("wuwa-game8-events"), fixture);
    expect(events.map((e) => e.title)).not.toContain("3.5 Events Summary");
  });

  test("publishes the events that only the summary block dates", async () => {
    // Neither of these appears in the Ongoing or Upcoming tables, so before the
    // summary block was readable they were silently absent from the calendar.
    const events = await runAdapter(adapter("wuwa-game8-events"), fixture);
    const titles = events.map((e) => e.title);
    expect(titles).toContain("Recaptured: Action Highlights");
    expect(titles).toContain("Mingshen Notices");
  });

  test("an unlock condition is still not a description", async () => {
    // "Unlocked by default" sits where the blurb would go and the page offers
    // no prose for this event anywhere, so the slot stays empty.
    const events = await runAdapter(adapter("wuwa-game8-events"), fixture);
    const aces = events.find((e) => e.title === "Ascendant Aces");
    expect(aces?.summary).toBeNull();
  });

  test("parses ranges carrying a year on both sides", async () => {
    const events = await runAdapter(adapter("wuwa-game8-events"), fixture);
    const jade = events.find((e) => e.title === "In Search of Lost Jade");
    expect(jade?.startsAt).toBe("2026-07-30T00:00:00.000Z");
    expect(jade?.endsAt).toBe("2026-08-13T00:00:00.000Z");
  });
});

describe("arknights wiki", () => {
  const fixture = "fixtures/arknights/akwiki-events-2026-08-17";
  const akwiki = adapter("arknights-akwiki-events");

  test("publishes the Global schedule and never the CN one", async () => {
    // Every row carries both, and CN runs about five months ahead. A reader on
    // Global told a CN date would be told an event ended in March that has not
    // started yet — the confidently-wrong date this product exists to prevent.
    const events = await runAdapter(akwiki, fixture);
    expect(events).toHaveLength(6); // the six rows of the Ongoing/upcoming table

    const crossing = events.find((e) => e.title === "[Story Collection] Crossing");
    expect(crossing?.startsAt).toBe("2026-08-13T00:00:00.000Z"); // Global
    // CN ran 2026/03/10 - 2026/03/17. Nothing in the output may fall there.
    for (const e of events) expect(e.startsAt > "2026-06-01").toBe(true);
  });

  test("takes the exact boundary the countdown states, on whichever side it is", async () => {
    // The page puts a machine-readable timer on the *next* boundary only: the
    // end while an event is running, the start while it is still upcoming. So
    // precision legitimately differs per event and per side.
    const events = await runAdapter(akwiki, fixture);

    const running = events.find((e) => e.title.startsWith("Vector Breakthrough"));
    expect(running?.endPrecision).toBe("exact");
    expect(running?.endsAt).toBe("2026-08-20T10:59:59.000Z");
    expect(running?.startPrecision).toBe("day");

    const upcoming = events.find((e) => e.title === "[Side Story] People, A People");
    expect(upcoming?.startPrecision).toBe("exact");
    expect(upcoming?.startsAt).toBe("2026-09-16T15:00:00.000Z");
    expect(upcoming?.endPrecision).toBe("day");
  });

  test("an exact instant never moves the day an event ID is built from", async () => {
    // The ID ends in startsAt.slice(0, 10). When an upcoming event goes live
    // its exact start disappears from the page and the day-precision date takes
    // over, so the two must agree on the day or every completion mark for that
    // event is orphaned the morning it starts.
    const events = await runAdapter(akwiki, fixture);
    for (const e of events) {
      expect(e.id.endsWith(e.startsAt.slice(0, 10))).toBe(true);
    }
  });

  test("reports one global end rather than inventing per-region ones", async () => {
    // Arknights serves all three of our regions from one Global server, which
    // is the opposite of Endfield. regionScoped means the source distinguishes
    // regions; this one does not.
    for (const e of await runAdapter(akwiki, fixture)) {
      expect(e.regionScoped).toBe(false);
      expect(e.regionEnds).toBeNull();
    }
  });

  test("the back catalogue under 'By year' stays off the calendar", async () => {
    // The same table class repeats further down the page for every event the
    // game has ever run. Inclusion has to stop at the next heading.
    const titles = (await runAdapter(akwiki, fixture)).map((e) => e.title);
    expect(titles).not.toContain("Ceremonial Rite");
    expect(titles.length).toBeLessThan(20);
  });

  test("fails loudly if the wiki drops the section or the table", async () => {
    const html = await Bun.file(`${fixture}.html`).text();
    const parser = arknightsWikiParser;
    expect(parser.canParse(html)).toBe(true);
    expect(parser.canParse(html.replace(/mrfz-wtable/g, "x-table"))).toBe(false);
    // MediaWiki emits both the modern anchor and a legacy percent-escaped one
    // (`Ongoing.2Fupcoming`) on the same heading, so a rename has to take both
    // away before the parser should give up on the page.
    expect(
      parser.canParse(html.replace(/id="Ongoing(\/|\.2F)upcoming"/g, 'id="Now"')),
    ).toBe(false);
  });
});

describe("wiki.gg parser", () => {
  test("reads exact per-region timers", async () => {
    // The first source that states region-scoped ends. Asia and the Americas
    // differ by hours, which is precisely what regionEnds exists to carry.
    const events = await runAdapter(
      adapter("endfield-wikigg-events"),
      "fixtures/endfield/wikigg-events-2026-08-14",
    );
    expect(events).toHaveLength(6);

    const heat = events.find((e) => e.title === "HEAT RAGE! MEGA ARENA!");
    expect(heat?.startPrecision).toBe("exact");
    expect(heat?.regionScoped).toBe(true);
    expect(heat?.regionEnds?.asia).toBe("2026-08-12T20:00:00.000Z");
    expect(heat?.regionEnds?.america).toBe("2026-08-13T09:00:00.000Z");
    // endsAt is the fallback for a region the source did not list, so it takes
    // the earliest — never promise more time than some region actually gets.
    expect(heat?.endsAt).toBe("2026-08-12T20:00:00.000Z");
  });

  test("links each event to its own wiki page", async () => {
    const events = await runAdapter(
      adapter("endfield-wikigg-events"),
      "fixtures/endfield/wikigg-events-2026-08-14",
    );
    for (const e of events) {
      expect(e.sourceUrl).toStartWith("https://endfield.wiki.gg/wiki/");
    }
  });
});

describe("fandom parser", () => {
  const fixture = "fixtures/r1999/fandom-events-2026-08-17";
  const r1999 = adapter("r1999-fandom-events");

  test("publishes only the events that have not ended", async () => {
    // The page is an archive: 154 rows spanning every version since 1.1, of
    // which six had not ended at the pinned clock. Counted independently off
    // the fixture before this expectation was written — the count is the guard
    // against a shape change making events vanish silently.
    const events = await runAdapter(r1999, fixture);
    expect(events).toHaveLength(6);
    for (const e of events) {
      expect(e.endsAt).not.toBeNull();
      expect(Date.parse(e.endsAt!)).toBeGreaterThanOrEqual(Date.parse(NOW));
    }
  });

  test("converts the stated UTC-5 offset rather than reading it as UTC", async () => {
    // "August 13th, 05:00 - September 21st, 2026, 04:59 (UTC-5)". Reading the
    // wall clock as UTC would put every boundary five hours early — and a start
    // that crossed a UTC midnight would move the event's ID with it.
    const events = await runAdapter(r1999, fixture);
    const version = events.find((e) => e.title === "On Another's Sorrow");
    expect(version?.startsAt).toBe("2026-08-13T10:00:00.000Z");
    expect(version?.endsAt).toBe("2026-09-21T09:59:00.000Z");
    expect(version?.startPrecision).toBe("exact");
    expect(version?.endPrecision).toBe("exact");
  });

  test("takes the title from the <b>, not the cell text", async () => {
    // A missing banner image renders as a red link whose visible text is
    // "File:A Stranger to Memory Lane Banner.png". A cell-text reader publishes
    // that filename as the event's name.
    const events = await runAdapter(r1999, fixture);
    const titles = events.map((e) => e.title);
    expect(titles).toContain("A Stranger to Memory Lane");
    for (const t of titles) {
      expect(t).not.toMatch(/^File:/);
      expect(t).not.toMatch(/\.png/i);
    }
  });

  test("carries the section heading as the summary and types from it", async () => {
    const events = await runAdapter(r1999, fixture);
    const story = events.find((e) => e.title === "The You That's Meant to Be");
    // The title alone says nothing about what kind of event it is; the section
    // it sits under does.
    expect(story?.summary).toBe("Character Story Events");
    expect(story?.type).toBe("story");
    // The [edit] link MediaWiki renders inside every heading is not part of it.
    for (const e of events) expect(e.summary).not.toMatch(/edit/i);
  });

  test("states one global end, not per-region ends", async () => {
    // Every row reads (UTC-5) and the page draws no regional distinction.
    for (const e of await runAdapter(r1999, fixture)) {
      expect(e.regionScoped).toBe(false);
      expect(e.regionEnds).toBeNull();
    }
  });

  test("rejects a body that is not an action=parse response", async () => {
    // The plain wiki page answers a non-browser client with a Cloudflare
    // interstitial. Feeding that to the parser must fail loudly rather than
    // report zero events, which reads downstream as "nothing is on".
    const interstitial = "<html><head><title>Just a moment...</title></head></html>";
    expect(fandomParser.canParse(interstitial)).toBe(false);
    expect(fandomParser.canParse('{"error":{"code":"missingtitle"}}')).toBe(false);
    expect(() =>
      r1999.parse(interstitial, {
        now: NOW,
        sourceUrl: r1999.url,
        sourceId: r1999.id,
        game: r1999.game,
      }),
    ).toThrow(/redesigned/);
  });

  test("a row stating no year on either half yields no event", async () => {
    // "February 20th, 05:00 - March 27th, 04:59 (UTC-5)" — the fixture has
    // exactly one, and there is no honest year to give it.
    const body = await Bun.file(`${fixture}.html`).text();
    const rendered = renderedHtml(body);
    expect(rendered).not.toBeNull();
    expect(rendered!).toContain("February 20th, 05:00 - March 27th, 04:59");
    expect(parseOrdinalDateTimeRange("February 20th, 05:00 - March 27th, 04:59 (UTC-5)")).toBeNull();
  });
});

describe("blue archive wiki", () => {
  const fixture = "fixtures/ba/bawiki-events-2026-08-17";
  const ba = adapter("ba-bawiki-events");

  /** A stand-in page with the tabber shape this parser navigates. */
  function tabbed(japanese: string, global: string): string {
    return `<div class="tabber"><header><nav>
      <a class="tabber__tab" id="tabber-Japanese_version-label" href="#tabber-Japanese_version">Japanese version</a>
      <a class="tabber__tab" id="tabber-Global_version-label" href="#tabber-Global_version">Global version</a>
      </nav></header><section>
      <article id="tabber-Japanese_version"><table class="wikitable">${japanese}</table></article>
      <article id="tabber-Global_version"><table class="wikitable">${global}</table></article>
      </section></div>`;
  }

  const GLOBAL_HEADER =
    "<tr><th>Name (EN)</th><th>Start date</th><th>End date</th><th>Notes</th></tr>";

  function parse(html: string) {
    return ba.parse(html, {
      now: NOW,
      sourceUrl: ba.url,
      sourceId: ba.id,
      game: ba.game,
    });
  }

  test("publishes the Global schedule and never the Japanese one", async () => {
    // Both panels are on the page and the Japanese one runs months ahead — the
    // same hazard as the CN column on the Arknights wiki. Counted independently
    // off the fixture: 98 Global rows, of which two had not ended at the pinned
    // clock. 104 Japanese rows are on the same page and none of them is ours.
    const events = await runAdapter(ba, fixture);
    expect(events).toHaveLength(2);
    expect(events.map((e) => e.title)).toEqual([
      "Code: BOX - The Shadow Approaching Millennium",
      "Pray-Ball! Swing for the Grand Slam!",
    ]);

    // Live on Global for the fixture's clock.
    expect(events[0]?.startsAt).toBe("2026-08-04T00:00:00.000Z");
    expect(events[0]?.endsAt).toBe("2026-08-18T00:00:00.000Z");

    // "Pandemic Hazard ~ Miracle Pancake ~" runs 2026-08-12 to 2026-08-26 on
    // the *Japanese* server and has not been scheduled on Global at all. It is
    // what this parser publishes if it slices from the Global tab's nav button
    // — which precedes the Japanese panel — instead of from the panel itself.
    for (const e of events) expect(e.title).not.toMatch(/Pandemic Hazard/);
  });

  test("the back catalogue stays off the calendar", async () => {
    // The table is an archive going back to 2021 with no "ongoing" heading to
    // gate on, so inclusion is decided against ctx.now.
    const events = await runAdapter(ba, fixture);
    for (const e of events) {
      expect(e.endsAt).not.toBeNull();
      expect(Date.parse(e.endsAt!)).toBeGreaterThanOrEqual(Date.parse(NOW));
    }
  });

  test("states day precision, because the page states no time of day", async () => {
    // Every boundary on this page is a bare `YYYY-MM-DD`. Day precision is the
    // honest reading, and it costs 0.05 of confidence on each side.
    for (const e of await runAdapter(ba, fixture)) {
      expect(e.startPrecision).toBe("day");
      expect(e.endPrecision).toBe("day");
      expect(e.startsAt.endsWith("T00:00:00.000Z")).toBe(true);
      expect(e.confidence).toBe(0.85);
    }
  });

  test("reports one global end rather than inventing per-region ones", async () => {
    // The panels are game *versions*, not our asia/america/europe regions —
    // Blue Archive Global is a single worldwide server and this page draws no
    // distinction inside it.
    for (const e of await runAdapter(ba, fixture)) {
      expect(e.regionScoped).toBe(false);
      expect(e.regionEnds).toBeNull();
    }
  });

  test("links each event to its own article, never to Special:", async () => {
    for (const e of await runAdapter(ba, fixture)) {
      expect(e.sourceUrl.startsWith("https://bluearchive.wiki/wiki/")).toBe(true);
      // robots.txt disallows Special:, and it is the wrong page to send a
      // reader to besides.
      expect(e.sourceUrl).not.toMatch(/Special:/);
    }
  });

  test("takes the Notes column as the summary and types from it", async () => {
    const events = await runAdapter(ba, fixture);
    // A rerun reuses the original's title verbatim, so the title alone cannot
    // say what kind of event it is. The Notes column can.
    expect(events.every((e) => e.summary === "Rerun")).toBe(true);
    expect(events.every((e) => e.type === "rerun")).toBe(true);
  });

  test("resolves columns from the header row rather than counting them", () => {
    // The Japanese table carries an extra `Name (JP)` column. If the Global one
    // ever gains it, fixed indices would feed a title to the date reader and
    // every row would fail to parse — emptying the lane with no error anywhere.
    const events = parse(
      tabbed(
        "",
        `<tr><th>Name (EN)</th><th>Name (JP)</th><th>Start date</th><th>End date</th></tr>
         <tr><td><a href="/wiki/Widened">Widened Table</a></td><td>ワイド</td>
             <td>2026-09-02</td><td>2026-09-16</td></tr>`,
      ),
    );
    expect(events).toHaveLength(1);
    expect(events[0]?.title).toBe("Widened Table");
    expect(events[0]?.startsAt).toBe("2026-09-02T00:00:00.000Z");
  });

  test("an upcoming row with no end date publishes as endsAt null", () => {
    // The source genuinely has not announced one. Inventing a plausible end is
    // the failure this product exists to prevent; a null end renders as such.
    const events = parse(
      tabbed(
        "",
        `${GLOBAL_HEADER}
         <tr><td><a href="/wiki/Soon">Announced, Undated</a></td>
             <td>2026-09-02</td><td>TBA</td><td></td></tr>`,
      ),
    );
    expect(events).toHaveLength(1);
    expect(events[0]?.endsAt).toBeNull();
    expect(events[0]?.endPrecision).toBe("unknown");
    expect(events[0]?.summary).toBeNull();
    expect(events[0]?.confidence).toBe(0.75); // held under the 0.8 gate
  });

  test("a started row with no end date yields nothing", () => {
    // On a page that is 98 rows of history, the end date is the only thing
    // separating a live event from a finished one. Without it there is no way
    // to tell, so the row is not publishable.
    const events = parse(
      tabbed(
        "",
        `${GLOBAL_HEADER}
         <tr><td><a href="/wiki/Old">Started, Undated</a></td>
             <td>2021-03-11</td><td></td><td></td></tr>`,
      ),
    );
    expect(events).toEqual([]);
  });

  test("finds the schedule by its shape, not by its position", async () => {
    // Three Global panels are on this page: the schedule, and the Mini-Event
    // and Joint Firing Drill tabbers whose ids are the same name with `_2` and
    // `_3` appended. Taking the first one works only until the page is
    // reordered — and those two head their name column `Name`, which is why
    // `Name (EN)` is what identifies the right table.
    const html = await Bun.file(`${fixture}.html`).text();
    expect(html).toContain('id="tabber-Global_version_2"');
    expect(html).toContain('id="tabber-Global_version_3"');

    const events = await runAdapter(ba, fixture);
    // Those two tables publish reward campaigns and firing drills. Nothing from
    // them may appear, and nothing from them can: their dates carry a wall
    // clock the page never gives a timezone for, so this reader takes neither.
    for (const e of events) expect(e.title).not.toMatch(/Exercise|rewards/i);
  });

  test("fails loudly if the wiki renames the tab or the columns", async () => {
    const html = await Bun.file(`${fixture}.html`).text();
    expect(blueArchiveWikiParser.canParse(html)).toBe(true);

    // A renamed panel leaves the two Global tabbers further down the page still
    // matching, so this is a real test of the header check rather than of the
    // id: neither of those is headed `Name (EN)`.
    expect(
      blueArchiveWikiParser.canParse(
        html.replace(/id="tabber-Global_version"/g, 'id="tabber-Worldwide"'),
      ),
    ).toBe(false);

    // A renamed column is the more likely change, and the more dangerous one:
    // without this it costs no error at all, just an empty Blue Archive lane.
    expect(
      blueArchiveWikiParser.canParse(html.replace(/Name \(EN\)/g, "Event")),
    ).toBe(false);
  });

  test("parses the redesigned unified schedule table (#eventtable)", async () => {
    const newFixture = "fixtures/ba/bawiki-events-2026-09-17";
    const html = await Bun.file(`${newFixture}.html`).text();
    expect(blueArchiveWikiParser.canParse(html)).toBe(true);

    const events = await runAdapter(ba, newFixture);
    // At NOW (2026-08-14), 5 events are live/upcoming on Global:
    // 1. Code: BOX - The Shadow Approaching Millennium (2026-08-04 to 2026-08-18)
    // 2. Special Mission: Lore Pursuit (2026-08-18 to 2026-09-01)
    // 3. Pray-Ball! Swing for the Grand Slam! (2026-09-01 to 2026-09-15)
    // 4. From Opera 0068 with Love! (starts 2026-09-15, endsAt null)
    // 5. Special Mission: Lore Pursuit (2026-09-15 to 2026-09-29)
    expect(events).toHaveLength(5);
    expect(events[0]?.title).toBe(
      "Code: BOX - The Shadow Approaching Millennium",
    );
    expect(events[0]?.type).toBe("rerun");
    expect(events[0]?.summary).toBe("Rerun");

    // Spot-check upcoming event without end date
    const permanent = events.find(
      (e) => e.title === "From Opera 0068 with Love!",
    );
    expect(permanent).toBeDefined();
    expect(permanent?.endsAt).toBeNull();
    expect(permanent?.endPrecision).toBe("unknown");

    // Fails loudly if #eventtable or its columns are missing
    expect(
      blueArchiveWikiParser.canParse(
        html.replace(/id="eventtable"/g, 'id="othertable"'),
      ),
    ).toBe(false);
    expect(
      blueArchiveWikiParser.canParse(
        html.replace(/GL Period/gi, "Global Schedule"),
      ),
    ).toBe(false);
  });
});

describe("hololive Dreams wiki", () => {
  const fixture = "fixtures/holodori/holodoriwiki-events-2026-08-18";
  const holo = adapter("holodori-holodoriwiki-events");

  function parse(html: string) {
    return holo.parse(html, {
      now: NOW,
      sourceUrl: holo.url,
      sourceId: holo.id,
      game: holo.game,
    });
  }

  /** A stand-in page with the two-heading shape this parser navigates. */
  function paged(current: string, past: string): string {
    return `<div class="mw-parser-output">
      <h2>Current Events</h2><table class="wikitable">${current}</table>
      <h2>Past Events</h2><table class="wikitable">${past}</table>
      </div>`;
  }

  const HEADER =
    "<tr><th>Logo</th><th>Event</th><th>Type</th><th>Start Date</th><th>End Date</th><th>Featured Members</th></tr>";

  const row = (title: string, type: string, start: string, end: string) =>
    `<tr><td></td><td>${title}</td><td>${type}</td><td>${start}</td><td>${end}</td><td></td></tr>`;

  test("publishes Current Events and never the Past Events table below it", async () => {
    // Counted independently off the fixture: the Current table holds three
    // rows and the Past table two, and the two tables are identically shaped —
    // so a reader that took every `wikitable` would put the back catalogue on
    // the calendar with nothing to distinguish it.
    const events = await runAdapter(holo, fixture);
    expect(events.map((e) => e.title)).toEqual([
      "Ultimate Summer For Me?",
      "Training Support Missions",
    ]);
    for (const e of events) {
      expect(e.title).not.toMatch(/Synced Summer Sparkles|Brand New Summer/);
    }
  });

  test("converts JST to UTC on both boundaries, to the minute", async () => {
    // This is the only wiki source here that states a timezone on every cell,
    // which is what earns `exact` on both sides without a per-region timer.
    const [spotlight, missions] = await runAdapter(holo, fixture);

    // 08/17/2026 8:00PM (JST) → 11:00Z the same day.
    expect(spotlight?.startsAt).toBe("2026-08-17T11:00:00.000Z");
    // 08/27/2026 7:59PM (JST) → 10:59Z.
    expect(spotlight?.endsAt).toBe("2026-08-27T10:59:00.000Z");
    // 08/30/2026 3:59AM (JST) → 18:59Z on the 29th: a small-hours JST boundary
    // lands on the *previous* UTC day, which is exactly the shift that makes
    // storing the source's own wall clock unusable.
    expect(missions?.endsAt).toBe("2026-08-29T18:59:00.000Z");

    for (const e of await runAdapter(holo, fixture)) {
      expect(e.startPrecision).toBe("exact");
      expect(e.endPrecision).toBe("exact");
      expect(e.confidence).toBe(0.95);
    }
  });

  test("reads 12PM as noon and 12AM as midnight", async () => {
    // The failure this guards is silent: a naive 12-hour reading puts a start
    // twelve hours out and still produces a valid-looking instant.
    const events = parse(
      paged(
        HEADER +
          row("Noon", "Mission", "08/20/2026 12:00PM (JST)", "08/21/2026 12:00AM (JST)"),
        HEADER,
      ),
    );
    expect(events).toHaveLength(1);
    // 12:00 JST → 03:00Z, not 00:00Z.
    expect(events[0]?.startsAt).toBe("2026-08-20T03:00:00.000Z");
    // 00:00 JST on the 21st → 15:00Z on the 20th, not noon.
    expect(events[0]?.endsAt).toBe("2026-08-20T15:00:00.000Z");
  });

  test("drops a row whose start is not a date, and keeps one whose end is not", async () => {
    // Both appear on the real page. `Beginner Mission` runs "Game Launch" →
    // "Unknown": no start means no event ID and no place on a calendar of
    // deadlines. An unannounced *end* is the opposite — it is a fact worth
    // publishing, and inventing one is the failure this product exists to
    // prevent.
    expect((await runAdapter(holo, fixture)).map((e) => e.title)).not.toContain(
      "Beginner Mission",
    );

    const events = parse(
      paged(
        HEADER +
          row("Open ended", "Mission", "08/20/2026 12:00PM (JST)", "Unknown") +
          row("No start", "Mission", "Game Launch", "08/21/2026 12:00PM (JST)"),
        HEADER,
      ),
    );
    expect(events.map((e) => e.title)).toEqual(["Open ended"]);
    expect(events[0]?.endsAt).toBeNull();
    expect(events[0]?.endPrecision).toBe("unknown");
    // An unannounced end is weaker evidence and the gate should see that.
    expect(events[0]?.confidence).toBe(0.8);
  });

  test("requires the stated timezone rather than falling back to UTC", async () => {
    // A cell that loses its `(JST)` is a missing fact, and a missing fact is a
    // dropped row here — not a nine-hour error nobody can see.
    const events = parse(
      paged(
        HEADER +
          row("Zoneless", "Mission", "08/20/2026 12:00PM", "08/21/2026 12:00PM") +
          row("Unknown zone", "Mission", "08/20/2026 12:00PM (XYZ)", "08/21/2026 12:00PM (XYZ)"),
        HEADER,
      ),
    );
    expect(events).toEqual([]);
  });

  test("takes the type from the source's own column, not from the title", async () => {
    // "Spotlight" is this game's word for a rate-up banner, and no reading of
    // "Ultimate Summer For Me?" would ever produce it.
    const [spotlight, missions] = await runAdapter(holo, fixture);
    expect(spotlight?.type).toBe("banner");
    expect(spotlight?.summary).toBe("Spotlight");
    expect(missions?.type).toBe("other");

    const events = parse(
      paged(
        HEADER +
          row("Rally", "Point Rally", "08/20/2026 12:00PM (JST)", "08/28/2026 12:00PM (JST)") +
          row("Scored", "Score Challenge", "08/20/2026 12:00PM (JST)", "08/28/2026 12:00PM (JST)"),
        HEADER,
      ),
    );
    // The game's two ranked scoring formats land in the same bucket, because
    // the game does not draw a distinction between them that we can act on.
    expect(events.map((e) => e.type)).toEqual(["challenge", "challenge"]);
  });

  test("a stale Current Events heading does not keep a finished event live", async () => {
    // The heading is maintained by hand and lags the dates by a few days. The
    // dates are the fact; the heading is someone's housekeeping.
    const events = parse(
      paged(
        HEADER +
          row("Over", "Mission", "07/01/2026 12:00PM (JST)", "07/20/2026 12:00PM (JST)"),
        HEADER,
      ),
    );
    expect(events).toEqual([]);
  });

  test("columns are resolved by name, so an inserted column moves nothing", async () => {
    // The first column is a logo and the last a cast list. Counting from either
    // end means one added column shifts every date one place, every row fails
    // to parse, and the lane empties with no error anywhere.
    const events = parse(
      `<div class="mw-parser-output"><h2>Current Events</h2><table class="wikitable">
        <tr><th>Logo</th><th>Banner</th><th>Event</th><th>Type</th><th>Start Date</th><th>End Date</th></tr>
        <tr><td></td><td></td><td>Shifted</td><td>Spotlight</td><td>08/20/2026 12:00PM (JST)</td><td>08/28/2026 12:00PM (JST)</td></tr>
      </table></div>`,
    );
    expect(events.map((e) => e.title)).toEqual(["Shifted"]);
    expect(events[0]?.startsAt).toBe("2026-08-20T03:00:00.000Z");
  });

  test("a renamed heading or column fails the run instead of emptying the lane", () => {
    const good = paged(HEADER, HEADER);
    expect(holodoriWikiParser.canParse(good)).toBe(true);

    // The heading the parser navigates by.
    expect(holodoriWikiParser.canParse(good.replace("Current Events", "Live Events"))).toBe(false);
    // A column it reads.
    expect(holodoriWikiParser.canParse(good.replace(/<th>Start Date<\/th>/g, "<th>Begins</th>"))).toBe(false);
  });

  test("links to the events page while every article is still a red link", async () => {
    // The wiki has no article for any of these events yet, so each title links
    // to `?action=edit&redlink=1` — a create-page form, and a `?action=` URL
    // this wiki's robots.txt disallows. Neither belongs in the feed.
    for (const e of await runAdapter(holo, fixture)) {
      expect(e.sourceUrl).toBe("https://holodori.wiki/wiki/Events");
      expect(e.sourceUrl).not.toMatch(/action=|redlink|Special:/);
    }

    // A real article, once one exists, is linked.
    const events = parse(
      paged(
        HEADER +
          row(
            '<a href="/wiki/Ultimate_Summer" title="Ultimate Summer">Ultimate Summer</a>',
            "Spotlight",
            "08/20/2026 12:00PM (JST)",
            "08/28/2026 12:00PM (JST)",
          ),
        HEADER,
      ),
    );
    expect(events[0]?.sourceUrl).toBe("https://holodori.wiki/wiki/Ultimate_Summer");
  });

  test("the page as of 2026-10-14 is the same template with nothing current — lapsed, not redesigned", async () => {
    // The zero CI rejected for three weeks. The template still matches, so the
    // parser is reading the page; what changed is that its editors stopped:
    // the newest row is 19 Sep, under Past Events, while the game ran a score
    // challenge 7–13 Oct that the page never listed. Current Events holds only
    // `Beginner Mission`, which has no start and is skipped by design.
    const html = await Bun.file("fixtures/holodori/holodoriwiki-events-2026-10-14.html").text();
    expect(holodoriWikiParser.canParse(html)).toBe(true);
    expect(
      holo.parse(html, {
        now: "2026-10-14T00:23:07.000Z",
        sourceUrl: holo.url,
        sourceId: holo.id,
        game: holo.game,
      }),
    ).toEqual([]);
    expect(holo.lapsed?.recorded).toBe("2026-10-14");
  });

  test("reports one global end rather than inventing per-region ones", async () => {
    // One worldwide service on a Japanese clock: the page states each boundary
    // once, in JST, with no per-region column anywhere.
    for (const e of await runAdapter(holo, fixture)) {
      expect(e.regionScoped).toBe(false);
      expect(e.regionEnds).toBeNull();
    }
  });
});

describe("Fate/Grand Order wiki", () => {
  const fixture = "fixtures/fgo/fandom-events-2026-08-18";
  const fgo = adapter("fgo-fandom-events");

  /** The page's three section dividers, as it draws them. */
  const divider = (label: string) =>
    `<div style="position: absolute;"><b><span style="color:#fff;">${label}</span></b></div>`;

  const block = (title: string, duration: string) =>
    `<h2><span class="mw-headline"><a href="/wiki/${title.replace(/ /g, "_")}"` +
    ` title="${title}">${title}</a></span></h2>` +
    `<p><b>Duration:</b> ${duration}</p>`;

  const envelope = (inner: string) =>
    JSON.stringify({ parse: { title: "Event List (US)", text: inner } });

  function parse(inner: string) {
    return fgo.parse(envelope(inner), {
      now: NOW,
      sourceUrl: fgo.url,
      sourceId: fgo.id,
      game: fgo.game,
    });
  }

  test("reads the English server, and the source url says so", () => {
    // The wiki publishes two schedules months apart — `Event_List` opens "This
    // page lists all Events in Fate/Grand Order Japan" — and the adapter must
    // be pointed at the other one. A JP date on an English calendar is the
    // akwiki CN column again.
    expect(fgo.url).toContain("Event_List_(US)");
    expect(fgo.url).not.toMatch(/page=Event_List&/);
  });

  test("publishes every ongoing event on the page and nothing else", async () => {
    // Counted independently off the fixture: four `<h2>` blocks carry a
    // `Duration:` line, all four between the ONGOING and FUTURE dividers.
    const events = await runAdapter(fgo, fixture);
    expect(events.map((e) => e.title)).toEqual([
      "FGO Summer 2026 Event",
      "Archetype Inception Chapter Release",
      "Ordeal Call III Clear Support Campaign",
      "Archetype Inception Part 3 Release Campaign",
    ]);
  });

  test("skips the FUTURE section, whose ETAs are a month with no day", async () => {
    // "August 2026" is not a start date, and a start date is half of an event
    // id. The upcoming table names events we would otherwise want.
    const events = await runAdapter(fgo, fixture);
    for (const e of events) {
      expect(e.title).not.toMatch(/Back to School|Downloads Campaign/);
      // Nothing on this page reaches us without both boundaries stated.
      expect(e.endsAt).not.toBeNull();
      expect(e.startPrecision).toBe("day");
      expect(e.endPrecision).toBe("day");
    }
  });

  test("skips the PAST section, 111 tables the page states no year for", async () => {
    const events = await runAdapter(fgo, fixture);
    expect(events).toHaveLength(4);
    for (const e of events) expect(e.title).not.toMatch(/Part 2 Release/);
  });

  test("strips the (US) article suffix from the title, never from the url", async () => {
    // The suffix disambiguates the English article from the Japanese one. It
    // is the article's name, so it stays in the link, and it is noise on a
    // calendar that shows one server, so it leaves the title.
    const [summer] = await runAdapter(fgo, fixture);
    expect(summer?.title).toBe("FGO Summer 2026 Event");
    expect(summer?.sourceUrl).toBe(
      "https://fategrandorder.fandom.com/wiki/FGO_Summer_2026_Event_(US)",
    );
    expect(summer?.id).toBe("fgo:fgo-summer-2026-event:2026-07-15");
  });

  test("keeps the day the page states rather than shifting it out of PDT", async () => {
    // The durations name a zone but no clock, so there is no time of day to
    // anchor a conversion to — and the day is half the event id.
    const [summer] = await runAdapter(fgo, fixture);
    expect(summer?.startsAt).toBe("2026-07-15T00:00:00.000Z");
    expect(summer?.endsAt).toBe("2026-09-01T00:00:00.000Z");
  });

  test("drops an ongoing row the wiki has not got round to moving", () => {
    // "Ongoing" is maintained by hand. holodori.wiki taught this one.
    const events = parse(
      divider("ONGOING EVENTS") +
        block("Finished Campaign", "June 1, 2026 ~ July 1, 2026 PDT") +
        block("Live Campaign", "August 1, 2026 ~ September 1, 2026 PDT") +
        divider("FUTURE EVENTS"),
    );
    expect(events.map((e) => e.title)).toEqual(["Live Campaign"]);
  });

  test("skips a duration missing a boundary rather than inventing one", () => {
    const events = parse(
      divider("ONGOING EVENTS") +
        block("Open Ended", "August 1, 2026 ~ TBD PDT") +
        block("No Year", "August 1 ~ September 1 PDT") +
        divider("FUTURE EVENTS"),
    );
    expect(events).toEqual([]);
  });

  test("yields nothing for the Japanese page, and canParse says why", () => {
    // `Event_List` has no dividers and no `Duration:` label on its archive
    // tables. Refusing it in `canParse` is what makes the runner reject the
    // body and hold the previous snapshot, instead of the lane going empty.
    const japanese =
      '<div><p>This page lists all Events in Fate/Grand Order Japan.</p>' +
      '<table id="082026" class="wikitable"><tr><th colspan="2">Azrael Mausoleum</th></tr>' +
      "<tr><td></td><td>August 2 ~ August 12</td></tr></table></div>";
    expect(fandomParser.canParse(envelope(japanese))).toBe(false);
    // And the seam turns that refusal into a loud failure rather than an
    // empty list, which is what makes the runner hold the previous snapshot.
    expect(() => parse(japanese)).toThrow(/redesigned/);
  });

  test("a renamed divider fails the source instead of emptying the lane", async () => {
    const html = JSON.parse(
      await Bun.file(`${fixture}.html`).text(),
    ).parse.text as string;
    expect(fandomParser.canParse(envelope(html))).toBe(true);
    expect(
      fandomParser.canParse(envelope(html.replace("ONGOING EVENTS", "LIVE NOW"))),
    ).toBe(false);
  });

  test("reports one global end rather than inventing per-region ones", async () => {
    // One worldwide server on Pacific time — the PDT on every duration.
    for (const e of await runAdapter(fgo, fixture)) {
      expect(e.regionScoped).toBe(false);
      expect(e.regionEnds).toBeNull();
    }
  });
});

describe("IOP Wiki (Girls' Frontline 2)", () => {
  const fixture = "fixtures/gfl2/iopwiki-events-2026-08-19";
  const gfl2 = adapter("gfl2-iopwiki-events");

  function parse(html: string) {
    return gfl2.parse(html, {
      now: NOW,
      sourceUrl: gfl2.url,
      sourceId: gfl2.id,
      game: gfl2.game,
    });
  }

  const HEADER =
    "<tr><th>Title</th><th>Period (start/end)</th><th>Server</th><th>Type</th><th>Comment</th></tr>";

  const row = (title: string, period: string, server: string, type = "Character Event") =>
    `<tr><td>${title}</td><td>${period}</td><td>${server}</td><td>${type}</td><td></td></tr>`;

  /** A stand-in page with the heading-fenced shape this parser navigates. */
  const paged = (main: string, betas = "") =>
    `<h2>Main Events</h2><h3>Event</h3><table class="gf-table event-period">${main}</table>
     <h2>Betas</h2><table class="gf-table event-period">${betas}</table>`;

  test("publishes only the EN server's rows", async () => {
    // The hazard this source has, and the only one that could put a
    // confidently wrong date on the calendar: CN, EN and JP rows share one
    // table and the Chinese schedule runs about a year ahead. Counted off the
    // fixture: 145 rows, 51 of them EN.
    const events = parse(
      paged(
        HEADER +
          row("异乡乐徽", "2027-08-06 10:00 - 2027-08-26 09:59 (UTC)", "CN") +
          row("Moonshroud Requiem", "2026-08-06 13:00 - 2026-08-26 22:59 (UTC)", "EN") +
          row("失意の翼の中で", "2026-11-06 13:00 - 2026-11-26 22:59 (UTC)", "JP"),
      ),
    );
    expect(events.map((e) => e.title)).toEqual(["Moonshroud Requiem"]);
  });

  test("fences out the Betas section", async () => {
    // Closed beta rows are dated exactly like everything else and parse
    // cleanly — onto a calendar of things nobody can play.
    const events = parse(
      paged(
        HEADER + row("Moonshroud Requiem", "2026-08-06 13:00 - 2026-08-26 22:59 (UTC)", "EN"),
        HEADER +
          row("Closed Beta Test (Sunborn)", "2026-08-10 12:00 - 2026-08-19 08:00 (UTC)", "EN", "Open Beta"),
      ),
    );
    expect(events.map((e) => e.title)).toEqual(["Moonshroud Requiem"]);
  });

  test("takes both boundaries exact, in the UTC the page states", async () => {
    const events = await runAdapter(gfl2, fixture);
    expect(events).toHaveLength(1);
    const [live] = events;
    expect(live?.title).toBe("Moonshroud Requiem");
    expect(live?.startsAt).toBe("2026-08-06T13:00:00.000Z");
    expect(live?.endsAt).toBe("2026-08-26T22:59:00.000Z");
    expect(live?.startPrecision).toBe("exact");
    expect(live?.endPrecision).toBe("exact");
    // Nothing was converted or assumed, which is what earns the top score.
    expect(live?.confidence).toBe(0.95);
  });

  test("drops a row that loses its zone rather than reading it as UTC", async () => {
    // The page states `(UTC)` on all 145 rows. If one ever stops, that row is
    // a wall clock with no zone — a missing fact, and the same call
    // `parseSlashClockZone` makes on the hololive wiki.
    const events = parse(
      paged(HEADER + row("Zoneless", "2026-08-06 13:00 - 2026-08-26 22:59", "EN")),
    );
    expect(events).toEqual([]);
  });

  test("prefers the stated Type over a guess from the title", async () => {
    // "Moonshroud Requiem" says nothing about being a character banner; the
    // page's own Type column does.
    const events = parse(
      paged(
        HEADER +
          row("Moonshroud Requiem", "2026-08-06 13:00 - 2026-08-26 22:59 (UTC)", "EN") +
          row("Corposant Part 1", "2026-08-07 13:00 - 2026-08-27 22:59 (UTC)", "EN", "Main Story Event") +
          row("Endless Projections", "2026-08-08 13:00 - 2026-08-28 22:59 (UTC)", "EN", "Combat Event"),
      ),
    );
    expect(events.map((e) => e.type)).toEqual(["banner", "story", "challenge"]);
  });

  test("word-infers a Type the wiki has not used before", async () => {
    // An unmapped value must not silently flatten to "other" — that is how a
    // taxonomy change goes unnoticed.
    const events = parse(
      paged(
        HEADER +
          row("Anniversary Login", "2026-08-06 13:00 - 2026-08-26 22:59 (UTC)", "EN", "Sign-in Event"),
      ),
    );
    expect(events[0]?.type).toBe("login");
  });

  test("publishes nothing from the back catalogue", async () => {
    // 145 rows go back to 2023 and nothing downstream drops a finished event,
    // so the currency gate is this parser's job.
    for (const e of await runAdapter(gfl2, fixture)) {
      expect(e.endsAt === null || e.endsAt > NOW).toBe(true);
    }
  });

  test("a redesign fails the source instead of emptying the lane", () => {
    // 47 tables on this page, most of them layout. "A table exists" proves
    // nothing; that the Title/Period/Server header row is still findable does.
    expect(() =>
      gfl2.parse("<h2>Main Events</h2><table><tr><th>Name</th><th>When</th></tr></table>", {
        now: NOW,
        sourceUrl: gfl2.url,
        sourceId: gfl2.id,
        game: gfl2.game,
      }),
    ).toThrow(/redesigned/);
  });
});

describe("Stella Sora wiki", () => {
  const fixture = "fixtures/stellasora/stellasorawiki-events-2026-08-19";
  const ss = adapter("stellasora-stellasorawiki-events");

  function parse(html: string) {
    return ss.parse(html, {
      now: NOW,
      sourceUrl: ss.url,
      sourceId: ss.id,
      game: ss.game,
    });
  }

  /**
   * The module as the template actually emits it — BEM underscores escaped as
   * `&#95;&#95;`, which is the detail a selector written from a browser's view
   * of the page gets wrong.
   */
  const banner = (name: string, href: string, start: string, end: string) =>
    `<div class="stellasora-home-banner">
       <div class="stellasora-home-banner&#95;&#95;name"><a href="${href}">${name}</a></div>
       <div class="stellasora-home-banner&#95;&#95;period">
         <time class="stellasora-time" datetime="${start}">x</time> —
         <time class="stellasora-time" datetime="${end}">y</time>
       </div></div>`;

  const carded = (banners: string) =>
    `<div class="stellasora-home-card stellasora-home-card--current stellasora-home-current">
       <div class="stellasora-home-current&#95;&#95;banners">${banners}</div></div>
     <div class="stellasora-home-card stellasora-home-card--navigation">
       <div class="stellasora-home-banner">
         <div class="stellasora-home-banner&#95;&#95;name">Not a banner</div>
         <div><time datetime="2026-08-01T00:00-07:00">z</time>
              <time datetime="2026-12-01T00:00-07:00">z</time></div></div></div>`;

  test("reads the four live banners, converting the stated offset", async () => {
    const events = await runAdapter(ss, fixture);
    expect(events.map((e) => e.title)).toEqual([
      "A Breezy Romance",
      "Afternoon Glimmer into the Green",
      "Bloom to the Bright Sun",
      "Tinges of Rainbow",
    ]);
    // 2026-08-17T20:00-07:00 → 03:00Z the next day. Cross-checked against the
    // wiki's own `Banner_List`, which prints `2026-08-18 03:00:00` for this
    // banner — the agreement that shows the unzoned table is UTC, and is still
    // only evidence, which is why we read this page instead.
    const bloom = events.find((e) => e.title === "Bloom to the Bright Sun");
    expect(bloom?.startsAt).toBe("2026-08-18T03:00:00.000Z");
    expect(bloom?.endsAt).toBe("2026-09-08T02:59:00.000Z");
    for (const e of events) {
      expect(e.startPrecision).toBe("exact");
      expect(e.endPrecision).toBe("exact");
      expect(e.type).toBe("banner");
    }
  });

  test("finds the module through its HTML-escaped class name", () => {
    // The template writes `&#95;&#95;` where a browser shows `__`. A selector
    // written against the decoded name matches nothing and empties the lane
    // with no error anywhere, which is the failure this codebase ranks worst.
    const events = parse(
      carded(
        banner("A Breezy Romance", "/wiki/A_Breezy_Romance", "2026-08-03T21:00-07:00", "2026-08-24T12:59-07:00"),
      ),
    );
    expect(events).toHaveLength(1);
  });

  test("stops at the next card rather than reading the whole page", () => {
    // Five more cards follow this one. An unbounded slice would publish
    // whichever of them grows a `<time>` element next.
    const events = parse(
      carded(
        banner("A Breezy Romance", "/wiki/A_Breezy_Romance", "2026-08-03T21:00-07:00", "2026-08-24T12:59-07:00"),
      ),
    );
    expect(events.map((e) => e.title)).toEqual(["A Breezy Romance"]);
  });

  test("refuses a red link's `?action=` href and falls back to the page", async () => {
    // Miraheze's robots.txt disallows `?action=`, and a create-page form is the
    // wrong place to send a reader. `holodori.ts` makes the same call.
    const events = await runAdapter(ss, fixture);
    const red = events.find((e) => e.title === "A Breezy Romance");
    expect(red?.sourceUrl).toBe("https://stellasora.miraheze.org/wiki/Main_Page");
    // The ones whose articles exist do get linked.
    expect(events.find((e) => e.title === "Tinges of Rainbow")?.sourceUrl).toBe(
      "https://stellasora.miraheze.org/wiki/Tinges_of_Rainbow/2026-08-17",
    );
  });

  test("drops a banner whose datetime states no offset", () => {
    // The sibling `Banner_List` prints exactly this — a wall clock with no zone
    // anywhere on the page — and reading it as UTC is the assumption this
    // source was chosen to avoid.
    const events = parse(
      carded(banner("Zoneless", "/wiki/Zoneless", "2026-08-03T21:00", "2026-08-24T12:59")),
    );
    expect(events).toEqual([]);
  });

  test("drops a banner missing one of its two timestamps", () => {
    // A start paired with an end read off the next banner would be a
    // confidently wrong date rather than a missing one.
    const events = parse(
      carded(
        `<div class="stellasora-home-banner">
           <div class="stellasora-home-banner&#95;&#95;name">Half</div>
           <div><time datetime="2026-08-03T21:00-07:00">x</time></div></div>`,
      ),
    );
    expect(events).toEqual([]);
  });

  test("a redesign fails the source instead of emptying the lane", () => {
    expect(() =>
      parse('<div class="stellasora-home-card">no module here</div>'),
    ).toThrow(/redesigned/);
    // The module present but its `<time>` children gone is equally a redesign.
    expect(() =>
      parse(
        `<div class="stellasora-home-current&#95;&#95;banners">
           <div class="stellasora-home-banner">Aug 3, 2026 — Aug 24, 2026</div></div>`,
      ),
    ).toThrow(/redesigned/);
  });
});

describe("Chaos Zero Nightmare (game8)", () => {
  const fixture = "fixtures/czn/game8-events-2026-08-19";
  const czn = adapter("czn-game8-events");

  test("reuses the game8 parser with no new parsing code", () => {
    // The whole point of this source: a ninth game8 page is a registry entry,
    // a fixture and a test. If this ever stops being true the page has moved
    // to a template the parser does not know.
    expect(czn.parserId).toBe("game8");
  });

  test("publishes the four datable events and skips the two without a start", async () => {
    // The page carries six current events. Two print `Start Date: -`, and no
    // start means no event ID — so skipping them is the rule working rather
    // than a silent drop. Counted independently off the fixture: six
    // `Start Date` rows, two of them `-`.
    const events = await runAdapter(czn, fixture);
    expect(events).toHaveLength(4);

    const titles = events.map((e) => e.title);
    expect(titles).toContain("Beach Cafe Festival");
    expect(titles).toContain("Chasing the Remanants of Light");
    // Both appear on the page and neither states a start.
    expect(titles).not.toContain("Full-Scale Offensive Season 3");
    expect(titles).not.toContain("Virtual Tactical Simulation - Yuki");
  });

  test("keeps Game8's day precision rather than inventing a clock", async () => {
    // Game8 prints "July 29, 2026" and no time of day anywhere on this page.
    for (const e of await runAdapter(czn, fixture)) {
      expect(e.startPrecision).toBe("day");
      expect(e.startsAt.endsWith("T00:00:00.000Z")).toBe(true);
    }
  });
});

describe("Umamusume (game8 banner pages)", () => {
  const fixture = "fixtures/uma/game8-events-2026-08-19";
  const uma = adapter("uma-game8-events");

  test("reads the four current banners, both columns of them", async () => {
    // Counted off the page: `All Current Banners` lays Standard and Paid
    // banners side by side inside one <table>, two rows each.
    const events = await runAdapter(uma, fixture);
    expect(events.map((e) => e.title)).toEqual([
      "3 Star Guaranteed 1.5 Anniversary Scout (Character)",
      "3 Star Guaranteed 1.5 Anniversary Scout (Support)",
      "Daiichi Ruby Power SSR and K.S. Miracle Guts SR",
      "Seeking the Pearl (Rocket☆Star)",
    ]);
    const pearl = events.find((e) => e.title === "Seeking the Pearl (Rocket☆Star)");
    // The page prints "8/12/2026 - 8/21/2026" and no time of day.
    expect(pearl?.startsAt).toBe("2026-08-12T00:00:00.000Z");
    expect(pearl?.endsAt).toBe("2026-08-21T00:00:00.000Z");
    expect(pearl?.startPrecision).toBe("day");
  });

  test("never publishes the Previous Banners table", async () => {
    // Dated exactly like the live rows and sitting directly below them, so the
    // only thing separating them is the heading. `previous events` does not
    // match `Previous Banners` — which is why that pattern was added.
    const titles = (await runAdapter(uma, fixture)).map((e) => e.title);
    expect(titles).not.toContain("Yukino Bijin (Darl'n Snowflake)");
    expect(titles).not.toContain(
      "Smart Falcon Power SSR and Silence Suzuka Speed SSR",
    );
  });
});

describe("game8 column vocabulary", () => {
  // The parser directly rather than through an adapter: `canParse` guards the
  // seam against a redesigned *page*, and these are hand-built table snippets.
  const parse = (html: string) =>
    game8Parser.parse(html, {
      now: NOW,
      // Hand-built table snippets, so the context is a label rather than a
      // claim about a game — these assert table shape, not any one page.
      sourceUrl: "https://game8.co/games/Genshin-Impact/archives/301601",
      sourceId: "genshin-game8-events",
      game: "genshin",
    });

  test("falls back to the second row when the first is a spanning label", () => {
    // Game8 lays two schedules side by side in one <table> and gives the pair a
    // label row. Reading that row as the header finds the range column at an
    // index no data row has, so every row fails to date and the table silently
    // yields nothing.
    const events = parse(
      `<h2>List of All Banners</h2><table>
         <tr><th>Standard Banners</th><th>Banner</th><th>Rating</th><th>Availability</th>
             <th>Paid Banners</th><th>Banner</th><th>Rating</th><th>Availability</th></tr>
         <tr><th>Banner</th><th>Rating</th><th>Availability</th></tr>
         <tr><td>Seeking the Pearl</td><td>★★★★☆</td><td>8/12/2026 - 8/21/2026</td></tr>
       </table>`,
    );
    expect(events.map((e) => e.title)).toEqual(["Seeking the Pearl"]);
  });

  test("row 0 still wins wherever it resolves both columns", () => {
    // The fallback must never let a page that parses today start reading a
    // different row. Here row 0 is a real header and row 1 is data.
    const events = parse(
      `<h2>Current Events</h2><table>
         <tr><th>Event</th><th>Duration</th></tr>
         <tr><td>First</td><td>8/12/2026 - 8/21/2026</td></tr>
         <tr><td>Second</td><td>8/13/2026 - 8/22/2026</td></tr>
       </table>`,
    );
    expect(events.map((e) => e.title)).toEqual(["First", "Second"]);
  });

  test("reads a banner-scheduling page's headings and columns", () => {
    const events = parse(
      `<h2>All Current Banners</h2><table>
         <tr><th>Banner</th><th>Availability (UTC)</th></tr>
         <tr><td>Live One</td><td>8/12/2026 - 8/21/2026</td></tr>
       </table>
       <h3>Previous Banners</h3><table>
         <tr><th>Banner</th><th>Availability</th></tr>
         <tr><td>Finished One</td><td>8/1/2026 - 8/9/2026</td></tr>
       </table>`,
    );
    expect(events.map((e) => e.title)).toEqual(["Live One"]);
  });

  test("`Banner Guides` is navigation, not a schedule", () => {
    // The widened title column must not turn Game8's nav tables into events.
    // This one has no range column at all, so it yields nothing either way —
    // the assertion is that widening `Event` to `Banner` did not change that.
    const events = parse(
      `<h2>Current Events</h2><table>
         <tr><th>Banner Guides</th></tr>
         <tr><td>List of All Banners</td><td>Upcoming Banners</td></tr>
       </table>`,
    );
    expect(events).toEqual([]);
  });
});

describe("Nikke wiki (the third Fandom template)", () => {
  const fixture = "fixtures/nikke/fandom-events-2026-08-19";
  const nikke = adapter("nikke-fandom-events");

  function parse(html: string) {
    return nikke.parse(html, {
      now: NOW,
      sourceUrl: nikke.url,
      sourceId: nikke.id,
      game: nikke.game,
    });
  }

  /** An `action=parse` envelope around one schedule table. */
  const wrapped = (rows: string, startHead = "Start(UTC+9)", endHead = "End(UTC+9)") =>
    JSON.stringify({
      parse: {
        text: `<table class="wikitable"><tr><th>Event</th><th>${startHead}</th>
          <th>${endHead}</th><th>Archived(?)</th></tr>${rows}</table>`,
      },
    });

  test("keeps the live event whose logo has not been uploaded", async () => {
    // The row that matters most and the one a naive reader drops: every title
    // here is an image read from <a title>, and the newest row is a red link
    // reading "File:Persona on Frontline logo.png". Losing it publishes a
    // calendar missing what is on right now.
    const titles = (await runAdapter(nikke, fixture)).map((e) => e.title);
    expect(titles).toContain("Persona on Frontline");
    for (const t of titles) expect(t).not.toMatch(/^File:/);
    for (const t of titles) expect(t).not.toMatch(/\.png$/i);
  });

  test("converts the stated UTC+9, carrying seconds", async () => {
    const events = await runAdapter(nikke, fixture);
    const persona = events.find((e) => e.title === "Persona on Frontline");
    // Start is a bare date, so it keeps the day the page printed.
    expect(persona?.startsAt).toBe("2026-08-12T00:00:00.000Z");
    expect(persona?.startPrecision).toBe("day");
    // End states 10 September 2026 04:59:59 (UTC+9) → 19:59:59Z the day before.
    expect(persona?.endsAt).toBe("2026-09-09T19:59:59.000Z");
    expect(persona?.endPrecision).toBe("exact");
  });

  test("a start with no clock keeps its printed day rather than shifting", () => {
    // Nine hours would move a bare date to the previous calendar day, and the
    // start's day is half an event ID. Same rule as the FGO page.
    const events = parse(
      wrapped(`<tr><td><a title="Bare Start">x</a></td><td>12 August 2026</td>
        <td>10 September 202604:59:59</td><td></td></tr>`),
    );
    expect(events[0]?.startsAt).toBe("2026-08-12T00:00:00.000Z");
    expect(events[0]?.id).toBe("nikke:bare-start:2026-08-12");
  });

  test("refuses a table whose columns stop naming the zone", () => {
    // No date on this page carries an offset next to it, so the header is the
    // only evidence of the zone. Losing it must empty the table, not default
    // the whole schedule to UTC — the Blue Archive hazard one column left.
    expect(() =>
      parse(
        wrapped(
          `<tr><td><a title="Zoneless">x</a></td><td>12 August 2026</td>
           <td>10 September 202604:59:59</td><td></td></tr>`,
          "Start",
          "End",
        ),
      ),
    ).toThrow(/redesigned/);
  });

  test("reads the offset the header states, not a hardcoded one", () => {
    const events = parse(
      wrapped(
        `<tr><td><a title="Shifted">x</a></td><td>12 August 2026</td>
         <td>10 September 202604:00:00</td><td></td></tr>`,
        "Start(UTC+2)",
        "End(UTC+2)",
      ),
    );
    expect(events[0]?.endsAt).toBe("2026-09-10T02:00:00.000Z");
  });

  test("publishes nothing that has already ended", async () => {
    for (const e of await runAdapter(nikke, fixture)) {
      expect(e.endsAt === null || e.endsAt > NOW).toBe(true);
    }
  });

  test("still reads the other two Fandom templates", async () => {
    // The branch is additive: r1999 and FGO must be untouched by it.
    expect((await runAdapter(adapter("r1999-fandom-events"),
      "fixtures/r1999/fandom-events-2026-08-17")).length).toBeGreaterThan(0);
    expect((await runAdapter(adapter("fgo-fandom-events"),
      "fixtures/fgo/fandom-events-2026-08-18")).length).toBeGreaterThan(0);
  });
});

describe("Infinity Nikki wiki (the fourth Fandom template)", () => {
  const fixture = "fixtures/nikki/fandom-events-2026-08-19";
  const nikki = adapter("nikki-fandom-events");

  function parse(html: string) {
    return nikki.parse(html, {
      now: NOW,
      sourceUrl: nikki.url,
      sourceId: nikki.id,
      game: nikki.game,
    });
  }

  const HEAD =
    "<tr><th>Event</th><th>Duration</th><th>Description</th><th>Type</th></tr>";
  const row = (title: string, duration: string, type = "Task") =>
    `<tr><td>${title}</td><td>${duration}</td><td>Blurb</td><td>${type}</td></tr>`;
  const wrapped = (sections: string) =>
    JSON.stringify({ parse: { text: sections } });
  const section = (heading: string, rows: string) =>
    `<h2><span class="mw-headline" id="x">${heading}</span></h2>
     <table class="article-table">${HEAD}${rows}</table>`;

  test("keeps a day-precision end until it has passed in every region", async () => {
    // The row is dated "August 15, 2026 04:00 - August 22, 2026 03:59" and the
    // clock is discarded, so `endsAt` is the 00:00Z placeholder. Retiring the
    // row on that placeholder drops it nine hours before `clockFor` calls it
    // over for an American reader — eleven, now that America is known to run
    // UTC-7 — and the reader watches the deadline they were counting down to
    // vanish on its last day, which is a silent drop.
    const html = await Bun.file(`${fixture}.html`).text();
    const at = (now: string) =>
      nikki
        .parse(html, {
          now,
          sourceUrl: nikki.url,
          sourceId: nikki.id,
          game: nikki.game,
        })
        .some((e) => e.title === "Inspiration Burst");

    expect(at("2026-08-22T01:00:00.000Z")).toBe(true);
    // 04:00 on the last server to roll, America's UTC-7. Past that it is over
    // everywhere.
    expect(at("2026-08-22T10:59:00.000Z")).toBe(true);
    expect(at("2026-08-22T11:01:00.000Z")).toBe(false);
  });

  test("takes the printed date at day precision and drops the clock", async () => {
    // The page states a wall clock on both sides and names no zone for it
    // anywhere. Publishing an instant would mean picking an offset, and the
    // offset moves the day — the start's day is half of every event ID.
    const events = await runAdapter(nikki, fixture);
    const gambit = events.find((e) => e.title === "Dawnlit Gambit");
    // "July 16, 2026 20:00 – August 27, 2026 12:49"
    expect(gambit?.startsAt).toBe("2026-07-16T00:00:00.000Z");
    expect(gambit?.endsAt).toBe("2026-08-27T00:00:00.000Z");
    for (const e of events) {
      expect(e.startPrecision).toBe("day");
      expect(e.endPrecision).toBe("day");
      expect(e.startsAt.endsWith("T00:00:00.000Z")).toBe(true);
    }
  });

  test("publishes 2026 events, which is the whole point of the source", async () => {
    // The Game8 page this replaces was last updated in August 2025 and had been
    // publishing year-old events as live ever since.
    const events = await runAdapter(nikki, fixture);
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) expect(e.startsAt >= "2026-01-01").toBe(true);
  });

  test("reads Current and Upcoming, never Permanent or Past", () => {
    const events = parse(
      wrapped(
        section("Current Events", row("Live", "July 16, 2026 20:00 – August 27, 2026 12:49")) +
        section("Upcoming Events", row("Soon", "August 15, 2026 04:00 – August 22, 2026 03:59")) +
        section("Permanent Events", row("Forever", "August 1, 2026 04:00 – December 1, 2026 03:59")) +
        section("Past Events", row("Over", "August 1, 2026 04:00 – December 1, 2026 03:59")),
      ),
    );
    expect(events.map((e) => e.title).sort()).toEqual(["Live", "Soon"]);
  });

  test("recovers a name from a red link's file, dated suffix and all", () => {
    // Both shapes appear on the page: a real subpage link carrying
    // "Name/2026-08-06", and a red link whose file is "Name 2026-08-06.png".
    // That date names the run, not the event, and the start date already keys it.
    const events = parse(
      wrapped(
        section(
          "Current Events",
          row(
            `<a href="/wiki/Special:Upload?wpDestFile=x.png" title="File:Alison&#39;s Travel Shop 2026-08-06.png">File:x.png</a>`,
            "August 6, 2026 20:00 – August 27, 2026 12:49",
          ) +
          row(
            `<a href="/wiki/Deep_Breakthrough/2026-07-20" title="Deep Breakthrough/2026-07-20">img</a>`,
            "July 20, 2026 04:00 – August 27, 2026 03:49",
          ),
        ),
      ),
    );
    expect(events.map((e) => e.title).sort()).toEqual([
      "Alison's Travel Shop",
      "Deep Breakthrough",
    ]);
    // Decoded, because an undecoded title becomes an undecoded localStorage key.
    expect(events.map((e) => e.id)).toContain(
      "nikki:alisons-travel-shop:2026-08-06",
    );
  });

  test("a row it cannot date yields nothing rather than a guess", () => {
    const events = parse(
      wrapped(section("Current Events", row("Undated", "Permanent"))),
    );
    expect(events).toEqual([]);
  });

  test("carries the page's own type and description through", async () => {
    const events = await runAdapter(nikki, fixture);
    const shop = events.find((e) => e.title === "Memory Hall");
    // Type column says "Store".
    expect(shop?.type).toBe("shop");
    expect(shop?.summary).toBeTruthy();
  });

  test("the page as of 2026-12-14 still holds finished Version 2.10 rows — recorded as lapsed", () => {
    // Current Events was never emptied after Version 2.10 ended on 2026-11-26,
    // while Upcoming Events says "There are no Events in this category." The
    // template matches, every row has passed, and `statesNoEvents` is rightly
    // false because Current Events still carries a populated table.
    const page = wrapped(
      section("Current Events", row("Ended 2.10 Task", "October 29, 2026 20:00 – November 26, 2026 03:59")) +
      `<h2><span class="mw-headline" id="u">Upcoming Events</span></h2><p>There are no Events in this category.</p>`,
    );
    expect(fandomParser.canParse(page)).toBe(true);
    expect(
      nikki.parse(page, {
        now: "2026-12-14T12:00:00.000Z",
        sourceUrl: nikki.url,
        sourceId: nikki.id,
        game: nikki.game,
      }),
    ).toEqual([]);
    expect(fandomParser.statesNoEvents?.(page)).toBe(false);
    expect(nikki.lapsed?.recorded).toBe("2026-12-14");
  });
});

describe("Infinity Nikki wiki between versions (the page states it is empty)", () => {
  const nikki = adapter("nikki-fandom-events");
  const emptied = "fixtures/nikki/fandom-events-2026-09-03";
  const populated = "fixtures/nikki/fandom-events-2026-08-19";

  function parse(html: string) {
    return nikki.parse(html, {
      now: NOW,
      sourceUrl: nikki.url,
      sourceId: nikki.id,
      game: nikki.game,
    });
  }

  test("still recognises the template when both tables have been emptied", async () => {
    // 2.7's events ended on 27 August and 2.8 was not listed yet, so the wiki
    // replaced both tables with "There are no Events in this category." The
    // page is otherwise untouched — `Past Events` still carries twenty tables
    // of the same shape. A detector that needs a populated row reads that as a
    // redesign and the runner reports a broken source that is merely quiet.
    const html = await Bun.file(`${emptied}.html`).text();
    expect(fandomParser.canParse(html)).toBe(true);
    expect(() => parse(html)).not.toThrow();
    expect(parse(html)).toEqual([]);
  });

  test("says the page states no events, and says it only when the page does", async () => {
    // The distinction the refresh gate turns on: a page that tells us it lists
    // nothing is a source we read correctly, not one that broke. Anything
    // weaker than the page's own words would let a real redesign through as an
    // empty calendar, which is the failure the zero-events gate exists for.
    const empty = await Bun.file(`${emptied}.html`).text();
    const full = await Bun.file(`${populated}.html`).text();
    expect(fandomParser.statesNoEvents?.(empty)).toBe(true);
    expect(fandomParser.statesNoEvents?.(full)).toBe(false);
  });

  test("does not claim emptiness for the other four Fandom templates", async () => {
    // `statesNoEvents` is asked of every Fandom source, so a loose check would
    // let a redesigned FGO or Nikke page store an empty snapshot.
    for (const fixture of [
      "fixtures/fgo/fandom-events-2026-08-18",
      "fixtures/genshin/fandom-events-2026-09-12",
      "fixtures/nikke/fandom-events-2026-08-19",
      "fixtures/r1999/fandom-events-2026-08-17",
    ]) {
      const html = await Bun.file(`${fixture}.html`).text();
      expect(fandomParser.statesNoEvents?.(html)).toBe(false);
    }
  });
});

describe("Genshin Impact wiki (the fifth Fandom template)", () => {
  const fixture = "fixtures/genshin/fandom-events-2026-09-12";
  const genshin = adapter("genshin-fandom-events");

  test("takes the title from caption display text, ignoring link title and img alt", async () => {
    const events = await runAdapter(genshin, fixture);
    // Display name: "Phantasmagoric Chronicle", link title: "Miliastra Pass/2026-08-12"
    expect(events.map((e) => e.title)).toContain("Phantasmagoric Chronicle");
    expect(events.map((e) => e.title)).not.toContain("Miliastra Pass");

    // Display name: "Stygian Onslaught: Battle of the Starburst", img alt: "Stygian Onslaught 2025-10-29"
    expect(events.map((e) => e.title)).toContain(
      "Stygian Onslaught: Battle of the Starburst",
    );
  });

  test("strips the dated subpage suffix from recurring event titles", async () => {
    const events = await runAdapter(genshin, fixture);
    // The raw cell text is "Overflowing Abundance 2026-09-14", which strips to "Overflowing Abundance"
    expect(events.map((e) => e.title)).toContain("Overflowing Abundance");
    for (const e of events) {
      expect(e.title).not.toMatch(/\s\d{4}-\d{2}-\d{2}$/);
    }
  });

  test("fences out past events and unparsed glossary tables", async () => {
    const events = await runAdapter(genshin, fixture);
    // Only current and upcoming events are parsed (16 events in fixture)
    expect(events.length).toBe(16);
    for (const e of events) {
      expect(e.status).toBe("published");
      expect(e.endsAt).not.toBeNull();
    }
  });

  test("parseGame preserves existing Game8 event IDs while adding Fandom events", async () => {
    const g8Html = await Bun.file(
      "fixtures/genshin/game8-events-2026-08-14.html",
    ).text();
    const fandomHtml = await Bun.file(
      "fixtures/genshin/fandom-events-2026-09-12.html",
    ).text();
    const g8Expected = JSON.parse(
      await Bun.file(
        "fixtures/genshin/game8-events-2026-08-14.expected.json",
      ).text(),
    ) as Array<{ id: string }>;

    const docs = new Map([
      ["genshin-game8-events", g8Html],
      ["genshin-fandom-events", fandomHtml],
    ]);

    const result = parseGame("genshin", docs, NOW);

    // All 9 Game8 IDs are preserved exactly (preventing localStorage key orphan)
    for (const expected of g8Expected) {
      expect(result.events.map((e) => e.id)).toContain(expected.id);
    }

    // Fandom contributes net-new events Game8 did not list (total 19 merged
    // events). This read 20 until 2026-10-14, and the twentieth was the battle
    // pass listed twice — `Battle Pass - Frostfarer` beside `Frostfarer`.
    expect(result.events.length).toBe(19);
    expect(result.events.filter((e) => /frostfarer/i.test(e.title))).toHaveLength(1);
    expect(result.conflicts).toHaveLength(0);

    // Corroboration bonus applies to overlapping events (0.85 -> 0.95)
    const corroborated = result.events.filter((e) => e.confidence > 0.85);
    expect(corroborated.length).toBe(6);
  });
});

describe("date-inversion guards and adapter validation", () => {
  test("game8Parser skips contradictory end <= start rows without losing valid siblings", () => {
    // Reproduces the 2026-12-14 HSR Game8 New Year typo ("12/23/2026 - 02/01/2026")
    // across column, labelled, and start/end table shapes.
    const html = `
      <h2 class="a-header--2">Current Events</h2>
      <h3 class="a-header--3">Upcoming Events</h3>
      <table class="a-table">
        <tr><th>Event</th><th>Duration</th></tr>
        <tr><td>4.8 Gift of Odyssey</td><td>Start: 12/23/2026 - 02/01/2026 Log in for 7 days!</td></tr>
        <tr><td>Planar Fissure</td><td>12/23/2026 - 01/05/2027</td></tr>
      </table>
      <h3 class="a-header--3">Labelled Invert</h3>
      <table class="a-table">
        <tr><th>Event Start</th><td>December 23, 2026</td></tr>
        <tr><th>Event End</th><td>February 1, 2026</td></tr>
      </table>
      <table class="a-table">
        <tr><th>Event</th><th>Duration</th></tr>
        <tr><td>Rowspan Invert</td><th>Start</th><td>December 23, 2026</td></tr>
        <tr><th>End</th><td>December 23, 2026</td></tr>
      </table>`;
    const events = game8Parser.parse(html, {
      game: "hsr",
      sourceId: "hsr-game8-events",
      sourceUrl: "https://game8.co/games/Honkai-Star-Rail/archives/408749",
      now: "2026-12-14T00:00:00.000Z",
    });
    expect(events.map((e) => e.title)).toEqual(["Planar Fissure"]);
  });

  test("toAdapter validates GachaEvent invariants at parse time", async () => {
    const html = await Bun.file("fixtures/hsr/game8-events-2026-08-14.html").text();
    const hsr = adapter("hsr-game8-events");
    expect(() =>
      hsr.parse(html, {
        now: "not-an-iso-timestamp",
        sourceUrl: hsr.url,
        sourceId: hsr.id,
        game: hsr.game,
      }),
    ).toThrow();
  });
});

describe("Zenless Zone Zero Fandom wiki", () => {
  const fixture = "fixtures/zzz/fandom-events-2026-12-14";

  test("strips missing-banner File:...png red-link text before the caption", async () => {
    const zzzFandom = adapter("zzz-fandom-events");
    const events = await runAdapter(zzzFandom, fixture, "2026-12-14T00:00:00.000Z");
    expect(events.map((e) => e.title)).toContain("Annihilation Simulacrum");
    for (const e of events) {
      expect(e.title).not.toMatch(/File:/i);
    }
  });

  test("zzz-game8-events outranks zzz-fandom-events on priority to preserve existing Game8 IDs", () => {
    expect(adapter("zzz-game8-events").priority).toBeGreaterThan(
      adapter("zzz-fandom-events").priority,
    );
  });
});

describe("Silver Palace (game8 Details-column events and banners)", () => {
  const eventsFixture = "fixtures/silverpalace/game8-events-2026-12-14";
  const bannersFixture = "fixtures/silverpalace/game8-banners-2026-12-14";
  const spNow = "2026-12-14T00:00:00.000Z";

  test("reads ongoing and upcoming limited/story events while excluding Permanent Gameplay rows", async () => {
    const events = await runAdapter(
      adapter("silverpalace-game8-events"),
      eventsFixture,
      spNow,
    );
    expect(events).toHaveLength(12);
    expect(events.map((e) => e.title)).toContain("Burned to Cinders");
    expect(events.map((e) => e.title)).toContain("Opening Sign In");
    expect(events.find((e) => e.title === "Opening Sign In")?.type).toBe("login");
    expect(events.find((e) => e.title === "Burned to Cinders")?.type).toBe("story");
    // Permanent Gameplay unlocks inside All Upcoming Events are filtered out.
    for (const permanent of [
      "Brainstorm: Phase 1",
      "Brainstorm: Phase 2",
      "Brainstorm Cognitive Cleansing",
      "Mobius Strip",
      "Brainstorm Tidal Effect",
    ]) {
      expect(events.map((e) => e.title)).not.toContain(permanent);
    }
  });

  test("reads current and upcoming limited banners, at their stated server time, and skips permanent banners", async () => {
    const banners = await runAdapter(
      adapter("silverpalace-game8-banners"),
      bannersFixture,
      spNow,
    );
    expect(banners).toHaveLength(5);
    for (const b of banners) {
      expect(b.type).toBe("banner");
      expect(b.startPrecision).toBe("day");
    }
    // `Jan. 04, 2027, 11:59 AM (Server Time)`: Asia's 11:59 is the earliest.
    expect(banners.find((b) => b.title === "The Ant's Revenge")?.endsAt).toBe(
      "2027-01-04T03:59:00.000Z",
    );
    expect(
      banners.find((b) => b.title === "The Rose Upon the Rood of Blood")?.endsAt,
    ).toBeNull();
    expect(banners.map((b) => b.title)).not.toContain("Beyond the Curtain");
    expect(banners.map((b) => b.title)).not.toContain("Hidden Pages");
  });

  test("parseGame merges Silver Palace events and banners with zero conflicts", async () => {
    const docs = new Map([
      ["silverpalace-game8-events", await Bun.file(`${eventsFixture}.html`).text()],
      ["silverpalace-game8-banners", await Bun.file(`${bannersFixture}.html`).text()],
    ]);
    const merged = parseGame("silverpalace", docs, spNow);
    expect(merged.events).toHaveLength(17);
    expect(merged.conflicts).toHaveLength(0);
  });
});

describe("Zenless Zone Zero Game8 banner schedule", () => {
  const fixture = "fixtures/zzz/game8-banners-2026-12-14";
  const zNow = "2026-12-14T00:00:00.000Z";

  test("reads the four dated Version 3.4 banners and ignores Banner History and permanent sections", async () => {
    const banners = await runAdapter(adapter("zzz-game8-banners"), fixture, zNow);
    expect(
      banners
        .map((b) => [b.title, b.type, b.startsAt, b.endsAt])
        .sort((x, y) => String(x[0]).localeCompare(String(y[0]))),
    ).toEqual([
      ["Alice Rerun Banner - Sworn to Noble Courage", "rerun", "2027-01-01T00:00:00.000Z", "2027-01-12T00:00:00.000Z"],
      ["Kafka Debut Banner - Final Act's Nocturne", "banner", "2027-01-01T00:00:00.000Z", "2027-01-21T00:00:00.000Z"],
      ["Robin Debut Banner - Radiant Timbre", "banner", "2026-12-02T00:00:00.000Z", "2027-01-12T00:00:00.000Z"],
      ["Sunbringer Debut Banner - Burning Night Into Day", "banner", "2026-12-02T00:00:00.000Z", "2027-01-12T00:00:00.000Z"],
    ]);
    for (const b of banners) {
      expect(b.startPrecision).toBe("day");
      expect(b.endPrecision).toBe("day");
      expect(b.regionScoped).toBe(false);
    }
  });
});

describe("Game8 additional sub-shapes (Aptitude Showcase, per-character Duration, dated image grid)", () => {
  test("reads an inline single-cell Duration row under an h3 event heading (HSR Aptitude Showcase)", () => {
    const html = `
      <h2 class="a-header--2">Honkai: Star Rail Recurring Events</h2>
      <h3 class="a-header--3">4.7 Phase 2 Aptitude Showcase</h3>
      <table class="a-table">
        <tr><th colspan="2">Version 4.7 Phase 2 Aptitude Showcase</th></tr>
        <tr><td colspan="2"><img alt="x"><hr class="a-table__line"><b class="a-bold">Duration:</b> December 02, 2026 - December 22, 2026</td></tr>
        <tr><th>Character</th><th>Rewards</th></tr>
        <tr><td>Nihilux - Aha</td><td>Stellar Jade x20</td></tr>
      </table>`;
    const events = game8Parser.parse(html, {
      game: "hsr",
      sourceId: "hsr-game8-events",
      sourceUrl: "https://game8.co/games/Honkai-Star-Rail/archives/408749",
      now: "2026-12-14T00:00:00.000Z",
    });
    expect(events).toHaveLength(1);
    expect(events[0]?.title).toBe("4.7 Phase 2 Aptitude Showcase");
    expect(events[0]?.type).toBe("challenge");
    expect(events[0]?.startsAt).toBe("2026-12-02T00:00:00.000Z");
    expect(events[0]?.endsAt).toBe("2026-12-22T00:00:00.000Z");
  });

  test("reads multiple <Subject> Duration rows in one detail table (CZN Virtual Tactical Simulation)", () => {
    const html = `
      <h2 class="a-header--2">Current Events</h2>
      <h3 class="a-header--3">Virtual Tactical Simulation - Blazebell</h3>
      <table class="a-table">
        <tr><th>Dahlia Duration</th><td>December 2 to December 23, 2026</td></tr>
        <tr><th>Rita Duration</th><td>November 24 to December 15, 2026</td></tr>
        <tr><th>Rewards</th><td>Crystals, Memory Fragment and Character Growth Materials</td></tr>
      </table>
      <p class="a-paragraph">Virtual Tactical Simulation for combatants Dahlia and Rita are currently available to try out.</p>`;
    const events = game8Parser.parse(html, {
      game: "czn",
      sourceId: "czn-game8-events",
      sourceUrl: "https://game8.co/games/Chaos-Zero-Nightmare/archives/559899",
      now: "2026-12-14T00:00:00.000Z",
    });
    expect(events.map((e) => [e.id, e.title, e.startsAt, e.endsAt])).toEqual([
      [
        "czn:virtual-tactical-simulation-rita:2026-11-24",
        "Virtual Tactical Simulation - Rita",
        "2026-11-24T00:00:00.000Z",
        "2026-12-15T00:00:00.000Z",
      ],
      [
        "czn:virtual-tactical-simulation-dahlia:2026-12-02",
        "Virtual Tactical Simulation - Dahlia",
        "2026-12-02T00:00:00.000Z",
        "2026-12-23T00:00:00.000Z",
      ],
    ]);
    expect(events[0]?.summary).toContain("Virtual Tactical Simulation for combatants Dahlia and Rita");
  });

  test("reads headerless multi-column image-grid cells when they carry full 4-digit-year ranges while skipping year-less cells", () => {
    const html = `
      <h2 class="a-header--2">Arknights Endfield Current Events</h2>
      <h3 class="a-header--3">Endfield 1.7 Events Schedule</h3>
      <table class="a-table">
        <tr>
          <td><img alt="a"><hr><a href="/games/Arknights-Endfield/archives/640187">Caps! Shrooms! FUNGI!</a><br>(Version 1.7)<br>11/25/2026 - 12/23/2026</td>
          <td><img alt="b"><hr><a href="/games/Arknights-Endfield/archives/576094">Roaming Wilderpaw Sign-In</a><br>(Version 1.7)<br>11/25/2026 - 12/23/2026</td>
        </tr>
        <tr>
          <td><img alt="c"><hr><a href="/games/Arknights-Endfield/archives/577042">Combat Drills</a><br>(Version 1.7)<br>11/25/2026 - 12/23/2026</td>
          <td><img alt="d"><hr><a href="/games/Arknights-Endfield/archives/610855">Echoes of War</a><br>(Version 1.4)<br>07/16</td>
        </tr>
      </table>`;
    const events = game8Parser.parse(html, {
      game: "endfield",
      sourceId: "endfield-game8-events",
      sourceUrl: "https://game8.co/games/Arknights-Endfield/archives/582468",
      now: "2026-12-14T00:00:00.000Z",
    });
    expect(events.map((e) => [e.title, e.type, e.startsAt, e.endsAt])).toEqual([
      ["Caps! Shrooms! FUNGI!", "other", "2026-11-25T00:00:00.000Z", "2026-12-23T00:00:00.000Z"],
      ["Combat Drills", "challenge", "2026-11-25T00:00:00.000Z", "2026-12-23T00:00:00.000Z"],
      ["Roaming Wilderpaw Sign-In", "login", "2026-11-25T00:00:00.000Z", "2026-12-23T00:00:00.000Z"],
    ]);
  });

  test("Endfield's dated Game8 image grid adds Combat Drills and pairs Roaming Wilderpaw Sign-In with wiki.gg", async () => {
    const docs = new Map([
      [
        "endfield-game8-events",
        await Bun.file("fixtures/endfield/game8-events-2026-12-14.html").text(),
      ],
      [
        "endfield-wikigg-events",
        await Bun.file("fixtures/endfield/wikigg-events-2026-12-14.html").text(),
      ],
    ]);
    const merged = parseGame("endfield", docs, "2026-12-14T12:00:00.000Z");
    const titles = merged.events.map((e) => e.title);
    expect(titles).toContain("Combat Drills");
    // Paired via titleExtends rather than duplicated; wiki.gg wins on priority/confidence.
    expect(titles).toContain("Roaming Wilderpaw");
    expect(titles).not.toContain("Roaming Wilderpaw Sign-In");
  });
});

describe("Where Winds Meet (Game8 events and seasons, year-less ranges by opt-in)", () => {
  const fixture = "fixtures/wwm/game8-events-2026-12-14";
  const now = "2026-12-14T00:00:00.000Z";

  test("reads the season and every datable ongoing event, with its blurb", async () => {
    const events = await runAdapter(adapter("wwm-game8-events"), fixture, now);
    expect(events).toHaveLength(17);
    const season = events.find((e) => e.title === "Season 5: Ever Aflame")!;
    expect([season.startsAt, season.endsAt]).toEqual(["2026-10-15T00:00:00.000Z", "2027-01-07T00:00:00.000Z"]);
    // Year-less, across New Year: "December 18 - January 1".
    const skiff = events.find((e) => e.title === "Skiff to Jiangnan")!;
    expect([skiff.startsAt, skiff.endsAt]).toEqual(["2026-12-18T00:00:00.000Z", "2027-01-01T00:00:00.000Z"]);
    expect(skiff.summary).toBe("Log in for 7 days to receive various rewards such as Lingering Melody and Resonating Melody.");
    expect(events.find((e) => e.title === "Your Legend Resounds")?.endsAt).toBe("2027-01-29T00:00:00.000Z");
  });

  test("an inverted range and a release with no end are dropped, and nothing previous leaks in", async () => {
    const titles = (await runAdapter(adapter("wwm-game8-events"), fixture, now)).map((e) => e.title);
    // Game8 printed "September 23, 2026 - January 6, 2026": a typo, not a date to guess at.
    expect(titles).not.toContain("Escape from Windkov");
    expect(titles).not.toContain("Campaign Heroes Compendium");
    expect(titles).not.toContain("Season 4: Forged Ahead");
    expect(titles).not.toContain("Spirit of the Grove");
  });
});
