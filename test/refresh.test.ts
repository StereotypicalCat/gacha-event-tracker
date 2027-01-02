import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  annotations,
  BROKEN_AFTER_FAILURES,
  DEFAULT_HOST_GAP_MS,
  outputs,
  parseArgs,
  runAttendance,
  runRefresh,
  stepSummary,
  type RefreshOptions,
  type RobotsGate,
} from "../scripts/refresh-sources.ts";
import type { Adapter, ParseContext } from "../src/ingest/adapters/types.ts";
import { SnapshotStore } from "../src/ingest/snapshots.ts";
import type { GachaEvent } from "../src/shared/schema.ts";

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const NOW = new Date("2026-08-15T12:00:00.000Z");
const UA = "gacha-event-tracker/1.0 (+https://example.test)";

let root: string;
let store: SnapshotStore;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "event-clock-refresh-"));
  store = new SnapshotStore(root);
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

/**
 * A stand-in adapter whose "parser" counts `<event>` tags, so a test can make a
 * body parse well, badly, or not at all without touching a real parser.
 */
function adapter(overrides: Partial<Adapter> = {}): Adapter {
  return {
    id: "genshin-game8-events",
    game: "genshin",
    url: "https://game8.co/games/Genshin-Impact/archives/301601",
    parserId: "game8",
    minIntervalMs: SIX_HOURS_MS,
    priority: 0,
    parse(html: string, _ctx: ParseContext): GachaEvent[] {
      if (html.includes("<broken>")) throw new Error("template not recognised");
      const count = html.match(/<event>/g)?.length ?? 0;
      return Array.from({ length: count }) as GachaEvent[];
    },
    ...overrides,
  };
}

const ALLOW_ALL: RobotsGate = {
  allows: async () => ({ allowed: true, reason: "robots.txt ok" }),
};

interface Call {
  url: string;
  headers: Record<string, string>;
}

function options(
  over: Partial<RefreshOptions> & { responder?: (call: Call) => Response },
): {
  opts: RefreshOptions;
  calls: Call[];
  rebuilds: { count: number };
  naps: number[];
} {
  const calls: Call[] = [];
  const rebuilds = { count: 0 };
  const naps: number[] = [];
  const responder =
    over.responder ?? (() => new Response("<html><event></event></html>"));

  const opts: RefreshOptions = {
    adapters: [adapter()],
    store,
    robots: ALLOW_ALL,
    fetchImpl: async (url, init) => {
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(
        (init?.headers ?? {}) as Record<string, string>,
      )) {
        headers[k] = v;
      }
      const call = { url, headers };
      calls.push(call);
      return responder(call);
    },
    userAgent: UA,
    now: () => NOW,
    // Recorded, never waited: the per-host gap is real seconds on a runner.
    sleep: async (ms: number) => {
      naps.push(ms);
    },
    dryRun: false,
    only: null,
    force: false,
    timeoutMs: 1000,
    log: () => {},
    rebuildFeed: async () => {
      rebuilds.count += 1;
    },
    ...over,
  };

  return { opts, calls, rebuilds, naps };
}

async function seed(html: string, at: string, eventCount: number | null) {
  await store.save("genshin-game8-events", {
    url: "https://game8.co/games/Genshin-Impact/archives/301601",
    body: html,
    etag: 'W/"v1"',
    lastModified: "Fri, 14 Aug 2026 09:00:00 GMT",
    at,
    eventCount,
  });
}

describe("a normal cycle", () => {
  test("fetches once, stores the body, rebuilds the feed", async () => {
    const { opts, calls, rebuilds } = options({});
    const summary = await runRefresh(opts);

    expect(calls).toHaveLength(1);
    expect(summary.outcomes[0]?.result).toBe("fetched");
    expect(summary.changed).toBe(1);
    expect(summary.hardFailure).toBeNull();
    expect(rebuilds.count).toBe(1);

    const snapshot = await store.read("genshin-game8-events");
    expect(snapshot?.html).toBe("<html><event></event></html>");
    expect(snapshot?.meta.eventCount).toBe(1);
    expect(snapshot?.state.lastConfirmedAt).toBe(NOW.toISOString());
  });

  test("identifies itself with a contact URL", async () => {
    const { opts, calls } = options({});
    await runRefresh(opts);
    expect(calls[0]?.headers["User-Agent"]).toBe(UA);
    expect(calls[0]?.headers["User-Agent"]).toContain("+https://");
  });

  test("sends the validators it was given last time", async () => {
    await seed("<html><event></event></html>", "2026-08-01T00:00:00.000Z", 1);
    const { opts, calls } = options({});
    await runRefresh(opts);

    expect(calls[0]?.headers["If-None-Match"]).toBe('W/"v1"');
    expect(calls[0]?.headers["If-Modified-Since"]).toBe(
      "Fri, 14 Aug 2026 09:00:00 GMT",
    );
  });

  test("304 reuses the cached snapshot and changes nothing", async () => {
    await seed("<html><event></event></html>", "2026-08-01T00:00:00.000Z", 1);
    const { opts, rebuilds } = options({
      responder: () => new Response(null, { status: 304 }),
    });
    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("unchanged");
    expect(summary.changed).toBe(0);
    expect(rebuilds.count).toBe(0);

    const snapshot = await store.read("genshin-game8-events");
    expect(snapshot?.html).toBe("<html><event></event></html>");
    expect(snapshot?.meta.contentChangedAt).toBe("2026-08-01T00:00:00.000Z");
    expect(snapshot?.meta.lastConfirmedAt).toBe(NOW.toISOString());
    expect(snapshot?.state.lastConfirmedAt).toBe(NOW.toISOString());
  });

  test("a 200 with identical bytes is not a change either", async () => {
    await seed("<html><event></event></html>", "2026-08-01T00:00:00.000Z", 1);
    const { opts, rebuilds } = options({});
    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("unchanged");
    expect(summary.changed).toBe(0);
    expect(rebuilds.count).toBe(0);
  });
});

describe("one request per source per six hours", () => {
  test("skips a source checked less than six hours ago", async () => {
    await store.recordCheck("genshin-game8-events", {
      at: new Date(NOW.getTime() - SIX_HOURS_MS + 1000).toISOString(),
      status: 200,
      ok: true,
    });

    const { opts, calls } = options({});
    const summary = await runRefresh(opts);

    expect(calls).toHaveLength(0);
    expect(summary.outcomes[0]?.result).toBe("skipped_interval");
    expect(summary.attempted).toBe(0);
    expect(summary.hardFailure).toBeNull();
  });

  test("--force asks a source that was not due, and says which", async () => {
    await store.recordCheck("genshin-game8-events", {
      at: new Date(NOW.getTime() - 1000).toISOString(),
      status: 200,
      ok: true,
    });

    const { opts, calls } = options({ force: true });
    const summary = await runRefresh(opts);

    expect(calls).toHaveLength(1);
    expect(summary.outcomes[0]?.result).not.toBe("skipped_interval");
    // Named, not merely permitted. Overriding an etiquette obligation quietly
    // is how the obligation stops being one.
    expect(summary.forced).toEqual(["genshin-game8-events"]);
    expect(summary.warnings.some((w) => w.includes("--force"))).toBe(true);
  });

  test("--force still sends conditional headers, so an unchanged page is a 304", async () => {
    // The whole reason forcing is defensible: the host is asked, not re-served.
    await seed("<html><event></event></html>", NOW.toISOString(), 1);
    await store.recordCheck("genshin-game8-events", {
      at: new Date(NOW.getTime() - 1000).toISOString(),
      status: 200,
      ok: true,
    });

    const { opts, calls } = options({
      force: true,
      responder: () => new Response(null, { status: 304 }),
    });
    const summary = await runRefresh(opts);

    expect(calls[0]?.headers["If-None-Match"]).toBe('W/"v1"');
    expect(summary.outcomes[0]?.result).toBe("unchanged");
  });

  test("--force sets aside the interval and nothing else", async () => {
    // robots is the gate it must never touch. A source that was not due AND is
    // disallowed stays skipped for the reason that actually matters.
    await store.recordCheck("genshin-game8-events", {
      at: new Date(NOW.getTime() - 1000).toISOString(),
      status: 200,
      ok: true,
    });

    const { opts, calls } = options({
      force: true,
      robots: {
        allows: async () => ({ allowed: false, reason: "disallowed by robots" }),
      },
    });
    const summary = await runRefresh(opts);

    expect(calls).toHaveLength(0);
    expect(summary.outcomes[0]?.result).toBe("skipped_robots");
  });

  test("a run that was due anyway is not reported as forced", async () => {
    // --force is a description of what happened, not of what was passed. A
    // summary that cried "forced" on an ordinary run would train the reader to
    // ignore the word.
    await store.recordCheck("genshin-game8-events", {
      at: new Date(NOW.getTime() - SIX_HOURS_MS).toISOString(),
      status: 200,
      ok: true,
    });

    const { opts, calls } = options({ force: true });
    const summary = await runRefresh(opts);

    expect(calls).toHaveLength(1);
    expect(summary.forced).toEqual([]);
    expect(summary.warnings).toEqual([]);
  });

  test("an ordinary run reports nothing forced", async () => {
    const { opts } = options({});
    const summary = await runRefresh(opts);
    expect(summary.forced).toEqual([]);
  });

  test("fetches again once the interval has elapsed", async () => {
    await store.recordCheck("genshin-game8-events", {
      at: new Date(NOW.getTime() - SIX_HOURS_MS).toISOString(),
      status: 200,
      ok: true,
    });

    const { opts, calls } = options({});
    await runRefresh(opts);
    expect(calls).toHaveLength(1);
  });

  test("a 2xx that is not 200 is not a page", async () => {
    // game8.co's edge answers a GitHub runner with 202 and a bot-management
    // body. `response.ok` admitted it, so it reached the parser and was reported
    // as "yielded 0 events" — the symptom, while the status that explained it
    // was never named. Six sources read that way for days.
    await seed("<html><event></event></html>", "2026-08-01T00:00:00.000Z", 1);
    const { opts } = options({
      responder: () =>
        new Response("<html>checking your browser</html>", {
          status: 202,
          headers: { Server: "AkamaiGHost" },
        }),
    });
    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("failed");
    expect(summary.outcomes[0]?.note).toContain("HTTP 202");
    expect(summary.outcomes[0]?.note).toContain("AkamaiGHost");
    // The page we already hold is still the page.
    expect((await store.read("genshin-game8-events"))?.html).toBe(
      "<html><event></event></html>",
    );
  });

  test("never retries a failure inside the same cycle", async () => {
    const { opts, calls } = options({
      responder: () => new Response("nope", { status: 500 }),
    });
    const summary = await runRefresh(opts);

    expect(calls).toHaveLength(1);
    expect(summary.outcomes[0]?.result).toBe("failed");
  });
});

describe("robots", () => {
  test("does not fetch a source robots.txt disallows", async () => {
    const { opts, calls } = options({
      robots: {
        allows: async () => ({ allowed: false, reason: "disallowed by robots" }),
      },
    });
    const summary = await runRefresh(opts);

    expect(calls).toHaveLength(0);
    expect(summary.outcomes[0]?.result).toBe("skipped_robots");
    expect(summary.warnings).toHaveLength(1);
  });

  test("fetching on an assumed robots permission is named in the summary", async () => {
    // The override cannot be silent: a permission nobody can re-read is one
    // nobody withdraws, so every host it applied to is reported by name and
    // warned about, on a run that otherwise looks completely ordinary.
    const { opts } = options({
      robots: {
        allows: async () => ({
          allowed: true,
          reason: "robots.txt returned 403; proceeding on a recorded permission",
          assumedOnForbidden: true,
        }),
      },
    });
    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("fetched");
    expect(summary.assumedRobots).toEqual(["game8.co"]);
    // Exactly one warning per host, and it carries the instruction. The host
    // was reported twice for a while — once from here and once from a second
    // loop in main() — which also left the run's "N warnings" count disagreeing
    // with the number of lines printed under it.
    const assumed = summary.warnings.filter((w) =>
      w.includes("--assume-robots-on-403"),
    );
    expect(assumed).toHaveLength(1);
    expect(assumed[0]).toContain("Re-read it in a browser");
  });

  test("an ordinary run reports no assumed hosts at all", async () => {
    const { opts } = options({});
    const summary = await runRefresh(opts);
    expect(summary.assumedRobots).toEqual([]);
  });

  test("one source blocked is a warning; all of them is a failure", async () => {
    const blocked = {
      allows: async (url: string) => ({
        allowed: !url.includes("Genshin"),
        reason: "disallowed by robots",
      }),
    };
    const two = [
      adapter(),
      adapter({
        id: "nte-game8-events",
        game: "nte",
        url: "https://game8.co/games/Neverness-to-Everness/archives/592073",
      }),
    ];

    const partial = await runRefresh(options({ adapters: two, robots: blocked }).opts);
    expect(partial.hardFailure).toBeNull();
    expect(partial.warnings).toHaveLength(1);

    // Fresh ids: the partial run above already checked one of the pair, and a
    // source checked minutes ago is skipped for the interval, not for robots.
    const all = await runRefresh(
      options({
        adapters: [
          adapter({ id: "hsr-game8-events", game: "hsr", url: "https://game8.co/a" }),
          adapter({ id: "zzz-game8-events", game: "zzz", url: "https://game8.co/b" }),
        ],
        robots: {
          allows: async () => ({ allowed: false, reason: "disallowed by robots" }),
        },
      }).opts,
    );
    expect(all.hardFailure).toContain("blocked all 2 sources");
  });

  test("robots is consulted before the page is requested", async () => {
    const order: string[] = [];
    const { opts } = options({
      robots: {
        allows: async () => {
          order.push("robots");
          return { allowed: true, reason: "ok" };
        },
      },
      responder: () => {
        order.push("page");
        return new Response("<html><event></event></html>");
      },
    });
    await runRefresh(opts);
    expect(order).toEqual(["robots", "page"]);
  });
});

describe("a source being down never blanks the feed", () => {
  test("an unreachable source is a warning, not a failure", async () => {
    await seed("<html><event></event></html>", "2026-08-01T00:00:00.000Z", 1);
    const { opts } = options({
      adapters: [
        adapter(),
        adapter({
          id: "nte-game8-events",
          game: "nte",
          url: "https://game8.co/games/Neverness-to-Everness/archives/592073",
        }),
      ],
      responder: (call) => {
        if (call.url.includes("Genshin")) throw new Error("ETIMEDOUT");
        return new Response("<html><event></event><event></event></html>");
      },
    });

    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("failed");
    expect(summary.outcomes[1]?.result).toBe("fetched");
    expect(summary.warnings).toHaveLength(1);
    expect(summary.hardFailure).toBeNull();
    // The old snapshot is untouched, so the feed keeps this game's events.
    expect((await store.read("genshin-game8-events"))?.html).toBe(
      "<html><event></event></html>",
    );
  });

  test("every source failing is a hard failure", async () => {
    const { opts, rebuilds } = options({
      adapters: [adapter(), adapter({ id: "nte-game8-events", game: "nte" })],
      responder: () => new Response("", { status: 503 }),
    });
    const summary = await runRefresh(opts);

    expect(summary.hardFailure).toContain("all 2 attempted sources failed");
    expect(rebuilds.count).toBe(0);
  });

  test("a body that no longer parses keeps the previous snapshot", async () => {
    await seed("<html><event></event></html>", "2026-08-01T00:00:00.000Z", 1);
    const { opts } = options({
      responder: () => new Response("<broken>"),
    });
    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("rejected");
    expect(summary.warnings[0]).toContain("did not parse");
    expect((await store.read("genshin-game8-events"))?.html).toBe(
      "<html><event></event></html>",
    );
  });

  test("a body that suddenly yields no events keeps the previous snapshot", async () => {
    await seed("<html><event></event></html>", "2026-08-01T00:00:00.000Z", 1);
    const { opts } = options({
      responder: () => new Response("<html>redesigned</html>"),
    });
    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("rejected");
    expect(summary.warnings[0]).toContain("0 events");
    expect((await store.read("genshin-game8-events"))?.meta.eventCount).toBe(1);
  });

  test("a first fetch that yields nothing is not stored either", async () => {
    // With no snapshot yet, storing an empty parse would make build-feed prefer
    // it over the checked-in fixture and quietly empty that game's calendar.
    const { opts } = options({
      responder: () => new Response("<html>redesigned</html>"),
    });
    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("rejected");
    expect(summary.changed).toBe(0);
    expect(await store.read("genshin-game8-events")).toBeNull();
  });

  test("a page that states it lists no events is stored, not rejected", async () => {
    // Infinity Nikki, 2026-09-03: 2.7's events had ended, 2.8 was not listed
    // yet, and the wiki replaced both tables with "There are no Events in this
    // category." Rejecting that costs the source its snapshot every cycle until
    // the next version ships, and three cycles of it reach the `broken` tier —
    // a build failing over a game that is merely between patches.
    await seed("<html><event></event></html>", "2026-08-01T00:00:00.000Z", 1);
    const { opts } = options({
      adapters: [
        adapter({ statesNoEvents: (html: string) => html.includes("<nothing-on>") }),
      ],
      responder: () => new Response("<html><nothing-on></nothing-on></html>"),
    });
    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("fetched");
    expect(summary.outcomes[0]?.eventCount).toBe(0);
    expect((await store.read("genshin-game8-events"))?.meta.eventCount).toBe(0);
    expect(summary.broken).toEqual([]);
  });

  test("an empty parse the page does not vouch for is still rejected", async () => {
    // The gate turns on the page's statement, never on the adapter merely being
    // able to make one — otherwise implementing `statesNoEvents` would quietly
    // switch off the zero-events gate for that source.
    await seed("<html><event></event></html>", "2026-08-01T00:00:00.000Z", 1);
    const { opts } = options({
      adapters: [
        adapter({ statesNoEvents: (html: string) => html.includes("<nothing-on>") }),
      ],
      responder: () => new Response("<html>redesigned</html>"),
    });
    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("rejected");
    expect((await store.read("genshin-game8-events"))?.meta.eventCount).toBe(1);
  });

  test("a steep drop is stored but flagged", async () => {
    await seed("<html>" + "<event></event>".repeat(10) + "</html>", "2026-08-01T00:00:00.000Z", 10);
    const { opts } = options({
      responder: () => new Response("<html><event></event></html>"),
    });
    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("fetched");
    expect(summary.outcomes[0]?.note).toContain("down from 10");
  });

  test("a body that dies mid-read is one source's failure, not the cycle's", async () => {
    // The headers arrive, then the connection resets. Read outside the try,
    // that rejection escaped refreshOne and took the whole run with it: the
    // sources after this one were never asked, no summary was printed, and
    // this source's lastCheckedAt was never written — so the six-hour floor
    // did not register a request we had already spent.
    const { opts, calls } = options({
      adapters: [
        adapter(),
        adapter({
          id: "nte-game8-events",
          game: "nte",
          url: "https://game8.co/games/Neverness-to-Everness/archives/592073",
        }),
      ],
      responder: (call) => {
        if (!call.url.includes("Genshin")) {
          return new Response("<html><event></event></html>");
        }
        return new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode("<html><event>"));
              controller.error(new Error("ECONNRESET"));
            },
          }),
          { status: 200 },
        );
      },
    });

    const summary = await runRefresh(opts);

    expect(calls).toHaveLength(2);
    expect(summary.outcomes[0]?.result).toBe("failed");
    expect(summary.outcomes[0]?.note).toContain("body unreadable");
    expect(summary.outcomes[1]?.result).toBe("fetched");
    expect(summary.hardFailure).toBeNull();

    // The request was spent, so it must be on the record.
    const state = await store.readState("genshin-game8-events");
    expect(state.lastCheckedAt).toBe(NOW.toISOString());
    expect(state.consecutiveFailures).toBe(1);
  });

  test("an unforeseen error in one source does not abort the others", async () => {
    // The robots gate itself blowing up is not something refreshOne guards;
    // the loop's backstop is what keeps the remaining sources alive.
    const { opts } = options({
      adapters: [
        adapter(),
        adapter({
          id: "nte-game8-events",
          game: "nte",
          url: "https://game8.co/games/Neverness-to-Everness/archives/592073",
        }),
      ],
      robots: {
        allows: async (url) => {
          if (url.includes("Genshin")) throw new Error("robots cache exploded");
          return { allowed: true, reason: "ok" };
        },
      },
    });
    const summary = await runRefresh(opts);

    expect(summary.outcomes).toHaveLength(2);
    expect(summary.outcomes[0]?.result).toBe("failed");
    expect(summary.outcomes[0]?.note).toContain("unexpected error");
    expect(summary.outcomes[1]?.result).toBe("fetched");
    expect(summary.hardFailure).toBeNull();
  });

  test("a feed that will not rebuild fails the run", async () => {
    const { opts } = options({
      rebuildFeed: async () => {
        throw new Error("build-feed exited 1");
      },
    });
    const summary = await runRefresh(opts);
    expect(summary.hardFailure).toContain("feed rebuild failed");
  });
});

describe("a page that is not UTF-8", () => {
  // "<html><event>イベント</event></html>" with the title in Shift_JIS.
  const SJIS_TITLE = [0x83, 0x43, 0x83, 0x78, 0x83, 0x93, 0x83, 0x67];
  const body = new Uint8Array([
    ...new TextEncoder().encode("<html><event>"),
    ...SJIS_TITLE,
    ...new TextEncoder().encode("</event></html>"),
  ]);

  test("is decoded with the charset the server declared", async () => {
    const { opts } = options({
      responder: () =>
        new Response(body, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=shift_jis" },
        }),
    });
    const summary = await runRefresh(opts);
    expect(summary.outcomes[0]?.result).toBe("fetched");

    const snapshot = await store.read("genshin-game8-events");
    // Read as UTF-8 this is U+FFFD soup, and mojibake in a title flows through
    // slugify into the event ID, which is a localStorage key.
    expect(snapshot?.html).toBe("<html><event>イベント</event></html>");
    expect(snapshot?.html).not.toContain("�");
  });

  test("stores the bytes as served, so a re-decode is still possible", async () => {
    const { opts } = options({
      responder: () =>
        new Response(body, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=shift_jis" },
        }),
    });
    await runRefresh(opts);

    const onDisk = new Uint8Array(
      await Bun.file(store.bodyPath("genshin-game8-events")).arrayBuffer(),
    );
    expect([...onDisk]).toEqual([...body]);
    // `bytes` is the served length, which is not the length of the decoded text.
    expect((await store.readMeta("genshin-game8-events"))?.bytes).toBe(
      body.byteLength,
    );
  });

  test("falls back to the document's own meta charset", async () => {
    const withMeta = new Uint8Array([
      ...new TextEncoder().encode('<html><head><meta charset="shift_jis"></head><event>'),
      ...SJIS_TITLE,
      ...new TextEncoder().encode("</event></html>"),
    ]);
    const { opts } = options({
      responder: () =>
        new Response(withMeta, {
          status: 200,
          headers: { "Content-Type": "text/html" },
        }),
    });
    await runRefresh(opts);
    expect((await store.read("genshin-game8-events"))?.html).toContain(
      "イベント",
    );
  });
});

describe("requests to one host are spaced", () => {
  // Eight of the twelve sources are game8.co pages. Each one is inside the
  // six-hour-per-source floor and the burst is still the shape a CDN throttles.
  const twoOnOneHost = () => [
    adapter({ id: "genshin-game8-events", url: "https://game8.co/a" }),
    adapter({ id: "hsr-game8-events", game: "hsr", url: "https://game8.co/b" }),
  ];

  test("the second request to a host waits", async () => {
    const { opts, calls, naps } = options({ adapters: twoOnOneHost() });
    await runRefresh(opts);

    expect(calls).toHaveLength(2);
    expect(naps).toEqual([DEFAULT_HOST_GAP_MS]);
  });

  test("the first request to a host does not", async () => {
    const { opts, naps } = options({
      adapters: [
        adapter({ id: "genshin-game8-events", url: "https://game8.co/a" }),
        adapter({
          id: "endfield-wikigg-events",
          game: "endfield",
          url: "https://endfield.wiki.gg/wiki/Event",
        }),
      ],
    });
    await runRefresh(opts);
    expect(naps).toEqual([]);
  });

  test("a host's own Crawl-delay wins over our default", async () => {
    const { opts, naps } = options({
      adapters: twoOnOneHost(),
      robots: {
        allows: async () => ({
          allowed: true,
          reason: "robots.txt ok",
          crawlDelayMs: 10_000,
        }),
      },
    });
    await runRefresh(opts);
    expect(naps).toEqual([10_000]);
  });

  test("a source we skip costs no wait", async () => {
    // Sleeping on behalf of a request we are not about to make buys the host
    // nothing and costs the cycle a minute.
    await store.recordCheck("hsr-game8-events", {
      at: NOW.toISOString(),
      status: 200,
      ok: true,
    });
    const { opts, calls, naps } = options({ adapters: twoOnOneHost() });
    await runRefresh(opts);

    expect(calls).toHaveLength(1);
    expect(naps).toEqual([]);
  });
});

describe("a source that has stopped answering", () => {
  // Genshin is turned away; Endfield answers. A cycle where *every* source fails
  // is already a hard failure, and this is the case that hid for three days: a
  // green run carrying one live source and the rest of the games on fixtures.
  const failing = () =>
    options({
      adapters: [
        adapter(),
        adapter({
          id: "endfield-wikigg-events",
          game: "endfield",
          url: "https://endfield.wiki.gg/wiki/Event",
        }),
      ],
      responder: (call) =>
        call.url.includes("Genshin")
          ? new Response("", {
              status: 403,
              headers: { Server: "cloudflare", "CF-Ray": "8f2a-CPH" },
            })
          : new Response("<html><event></event></html>"),
    });

  test("one bad cycle is a warning, not a verdict", async () => {
    const summary = await runRefresh(failing().opts);
    expect(summary.warnings).toHaveLength(1);
    expect(summary.broken).toEqual([]);
    expect(summary.hardFailure).toBeNull();
  });

  test("names what turned us away, so 403 can be acted on", async () => {
    const summary = await runRefresh(failing().opts);
    // "HTTP 403" alone reads the same whether the page moved behind a login or
    // a CDN decided the runner is a bot farm.
    expect(summary.outcomes[0]?.note).toContain("HTTP 403");
    expect(summary.outcomes[0]?.note).toContain("cloudflare");
    expect(summary.outcomes[0]?.note).toContain("cf-ray");
  });

  test("a verbose header cannot run away with the note", async () => {
    // The note goes into a `::warning::` workflow command and a markdown table
    // cell, and Server is a string from a host we do not control. A value
    // carrying a control character is refused by the runtime — a `Response`
    // cannot be constructed with one — so length is the part left to hold.
    const { opts } = options({
      responder: () =>
        new Response("", {
          status: 503,
          headers: { Server: "cloudflare-".repeat(20) },
        }),
    });
    const summary = await runRefresh(opts);
    const note = summary.outcomes[0]?.note ?? "";

    expect(note).toStartWith("HTTP 503 (cloudflare-");
    expect(note.length).toBeLessThan(60);
    for (const line of annotations({ ...summary, broken: [] })) {
      expect(line).not.toInclude("\n");
    }
  });

  test("three cycles running is broken, and still exits without a hard failure", async () => {
    let summary = await runRefresh(failing().opts);
    for (let i = 1; i < BROKEN_AFTER_FAILURES; i += 1) {
      // Each cycle is a fresh run six hours later, so the interval is clear.
      const later = new Date(NOW.getTime() + i * SIX_HOURS_MS);
      summary = await runRefresh({ ...failing().opts, now: () => later });
    }

    expect(summary.broken).toHaveLength(1);
    expect(summary.broken[0]?.consecutiveFailures).toBe(BROKEN_AFTER_FAILURES);
    expect(summary.broken[0]?.lastStatus).toBe(403);
    expect(summary.broken[0]?.lastConfirmedAt).toBeNull();
    // Not a hard failure: the workflow has to commit the sources that did work
    // before it turns the run red.
    expect(summary.hardFailure).toBeNull();
  });

  test("stays broken while it is being skipped for the interval", async () => {
    // The streak is the point. A source dead for days that happens to be inside
    // its six-hour window this cycle has not recovered.
    for (let i = 0; i < BROKEN_AFTER_FAILURES; i += 1) {
      const at = new Date(NOW.getTime() + i * SIX_HOURS_MS);
      await runRefresh({ ...failing().opts, now: () => at });
    }
    const soonAfter = new Date(
      NOW.getTime() + (BROKEN_AFTER_FAILURES - 1) * SIX_HOURS_MS + 60_000,
    );
    const summary = await runRefresh({ ...failing().opts, now: () => soonAfter });

    expect(summary.outcomes[0]?.result).toBe("skipped_interval");
    expect(summary.broken).toHaveLength(1);
  });

  test("one good cycle clears it", async () => {
    for (let i = 0; i < BROKEN_AFTER_FAILURES; i += 1) {
      const at = new Date(NOW.getTime() + i * SIX_HOURS_MS);
      await runRefresh({ ...failing().opts, now: () => at });
    }
    const recovered = new Date(
      NOW.getTime() + BROKEN_AFTER_FAILURES * SIX_HOURS_MS,
    );
    const summary = await runRefresh({
      ...options({}).opts,
      now: () => recovered,
    });

    expect(summary.outcomes[0]?.result).toBe("fetched");
    expect(summary.broken).toEqual([]);
  });

  test("a dry run reports no health, because it asked nothing", async () => {
    for (let i = 0; i < BROKEN_AFTER_FAILURES; i += 1) {
      const at = new Date(NOW.getTime() + i * SIX_HOURS_MS);
      await runRefresh({ ...failing().opts, now: () => at });
    }
    const summary = await runRefresh(options({ dryRun: true }).opts);
    expect(summary.broken).toEqual([]);
  });
});

describe("a source recorded as lapsed", () => {
  // hololive Dreams, 2026-10-14: holodori.wiki answers 200 every cycle with an
  // intact page whose editors stopped adding events, and no other source can
  // be fetched. A person recorded that; the run should say so without turning
  // red every cycle over something nobody here can fix.
  const LAPSED = { recorded: "2026-10-14", reason: "editors stopped adding events" };

  async function emptyCycles(lapsedAdapter: Adapter, body: string, status = 200) {
    await seed("<html><event></event></html>", NOW.toISOString(), 1);
    let summary = await runRefresh(
      options({ adapters: [lapsedAdapter], responder: () => new Response(body, { status }) }).opts,
    );
    for (let i = 1; i <= BROKEN_AFTER_FAILURES; i += 1) {
      const later = new Date(NOW.getTime() + i * SIX_HOURS_MS);
      summary = await runRefresh({
        ...options({
          adapters: [lapsedAdapter],
          responder: () => new Response(body, { status }),
        }).opts,
        now: () => later,
      });
    }
    return summary;
  }

  test("an empty page it keeps answering with is a warning, not broken", async () => {
    const summary = await emptyCycles(adapter({ lapsed: LAPSED }), "<html></html>");

    expect(summary.outcomes[0]?.result).toBe("rejected");
    expect(summary.broken).toEqual([]);
    expect(summary.warnings.join("\n")).toInclude(
      "genshin-game8-events: lapsed (recorded 2026-10-14, editors stopped adding events)",
    );
  });

  test("it is still broken when it stops answering", async () => {
    const summary = await emptyCycles(adapter({ lapsed: LAPSED }), "denied", 403);
    expect(summary.broken).toHaveLength(1);
  });

  test("a source with no such record is broken as before", async () => {
    const summary = await emptyCycles(adapter(), "<html></html>");
    expect(summary.broken).toHaveLength(1);
  });

  test("events coming back say the record is out of date", async () => {
    const { opts } = options({
      adapters: [adapter({ lapsed: LAPSED })],
      responder: () => new Response("<html><event></event><event></event></html>"),
    });
    const summary = await runRefresh(opts);

    expect(summary.outcomes[0]?.result).toBe("fetched");
    expect(summary.warnings.join("\n")).toInclude(
      "genshin-game8-events is listing events again; remove `lapsed` from its registry entry",
    );
  });
});

describe("what the runner reports to the runner", () => {
  // Warnings on stdout are invisible unless someone opens the log, which is how
  // six of seven sources failed every cycle for three days under a green tick.
  const broken = {
    outcomes: [
      {
        sourceId: "genshin-game8-events",
        result: "failed" as const,
        note: "HTTP 403 (cloudflare, cf-ray)",
        status: 403,
        eventCount: 9,
      },
    ],
    changed: 0,
    articlesChanged: 0,
    attempted: 1,
    confirmed: 0,
    warnings: ["genshin-game8-events: HTTP 403 (cloudflare, cf-ray)"],
    broken: [
      {
        sourceId: "genshin-game8-events",
        consecutiveFailures: 4,
        lastStatus: 403,
        lastConfirmedAt: "2026-08-14T05:27:00.000Z",
      },
    ],
    hardFailure: null,
    assumedRobots: [],
    forced: [],
  };

  test("a broken source becomes an annotation on the run page", () => {
    const lines = annotations(broken);
    expect(lines[0]).toStartWith("::error title=genshin-game8-events");
    expect(lines[0]).toContain("4 cycles failing");
    expect(lines[0]).toContain("last status 403");
    expect(lines.some((l) => l.startsWith("::warning"))).toBe(true);
    // A newline inside an annotation truncates it at the runner.
    for (const line of lines) expect(line).not.toInclude("\n");
  });

  test("an assumed robots permission annotates an otherwise green run", () => {
    // This is now the scheduled run's standing state, not an exception: the cron
    // passes --assume-robots-on-403, so every cycle fetches four Fandom sources
    // on a permission it could not re-read. That warning is the whole
    // compensating control for the risk being accepted (AGENTS.md § Scraping
    // conduct), and a summary line can be scrolled past where a run-page
    // annotation cannot — so it has to survive as one even when nothing is
    // broken and there is no error to draw the eye.
    const green = {
      ...broken,
      broken: [],
      warnings: [
        "reverse1999.fandom.com: fetched on --assume-robots-on-403 — its " +
          "robots.txt was NOT read this run. Re-read it in a browser.",
      ],
      assumedRobots: ["reverse1999.fandom.com"],
    };
    const lines = annotations(green);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toStartWith("::warning title=refresh::");
    expect(lines[0]).toContain("--assume-robots-on-403");
    expect(lines[0]).toContain("reverse1999.fandom.com");
    expect(lines[0]).not.toInclude("\n");
  });

  test("nothing to say means no annotations", () => {
    expect(annotations({ ...broken, warnings: [], broken: [] })).toEqual([]);
  });

  test("the step summary carries the status codes", () => {
    const md = stepSummary(broken);
    expect(md).toContain("1 broken");
    expect(md).toContain("genshin-game8-events");
    expect(md).toContain("403");
    // A note holding a pipe would otherwise split the row into new columns.
    expect(stepSummary({
      ...broken,
      outcomes: [{ ...broken.outcomes[0]!, note: "a | b" }],
    })).toContain("a \\| b");
  });

  test("broken is an output, not an exit code", () => {
    // Exiting non-zero would skip the commit and throw away the pages that did
    // arrive; the workflow fails on this output after committing instead.
    expect(outputs(broken)).toContain("broken=1");
    expect(outputs(broken)).toContain("changed=0");
  });
});

describe("the workflows that drive the refresh", () => {
  // These three defects live in YAML, and each one is silent: nothing fails,
  // the site just quietly carries wrong or stale data. Asserting on the file
  // is the only offline way to keep them fixed.
  const read = (name: string) =>
    Bun.file(new URL(`../.gitea/workflows/${name}`, import.meta.url)).text();

  test("ci.yml restores the refresh bookkeeping before it builds the feed", async () => {
    // lastConfirmedAt lives only in the gitignored snapshots/*.state.json. If
    // the job that builds the deployed feed never restores that cache,
    // freshnessAt falls back to contentChangedAt and the UI calls a source
    // stale two days after its bytes last moved — which for a wiki page is
    // most of the time.
    const ci = await read("ci.yml");
    const restores = ci.split("actions/cache/restore@").length - 1;
    expect(restores).toBeGreaterThanOrEqual(2); // the check job and the build job
    expect(ci).toContain("snapshots/*.state.json");
    // Restore only: refresh.yml owns writing it.
    expect(ci).not.toContain("actions/cache/save@");

    const buildJob = ci.slice(ci.indexOf("  build:"), ci.indexOf("  image:"));
    expect(buildJob).toContain("actions/cache/restore@");
  });

  test("refresh.yml saves its cache under a key that changes per attempt", async () => {
    // github.run_id is stable across re-runs, so a re-run's save is skipped and
    // the next run restores bookkeeping from before it — losing the record of
    // requests we did make.
    const refresh = await read("refresh.yml");
    const saveKey = /key: (refresh-state-[^\n]*)\n/g;
    const keys = [...refresh.matchAll(saveKey)].map((m) => m[1] ?? "");
    const savedKey = keys.find((k) => k.includes("run_id"));
    expect(savedKey).toBeDefined();
    expect(savedKey).toContain("github.run_attempt");
  });

  test("refresh.yml survives losing a push race without ever forcing", async () => {
    // A human push landing mid-job made the push non-fast-forward: the fetched
    // pages were thrown away while the bookkeeping had already spent their
    // six-hour budget.
    const refresh = await read("refresh.yml");
    expect(refresh).toContain("git rebase");
    expect(refresh).toMatch(/for attempt in/);
    // Scoped to `git push`, because the bare substring `--force` also matches
    // the refresh runner's own `--force` flag, which the dispatch inputs now
    // offer and which has nothing to do with rewriting a branch. What must stay
    // impossible is a force push — including `--force-with-lease`, which is
    // still one.
    expect(refresh).not.toMatch(/git push[^\n]*(--force|--force-with-lease|\s-f\b)/);
    expect(refresh).not.toContain("-f origin");
    expect(refresh).not.toContain("push --force");
  });

  test("refresh.yml lets the cron assume robots, and never lets it force", async () => {
    // The two overrides are deliberately not symmetrical any more. --force stays
    // reachable only through a dispatch input: a schedule that forces every cycle
    // is a shorter interval with extra steps, and the interval is the obligation.
    // --assume-robots-on-403 is passed by the cron on purpose (owner's decision,
    // 2026-08-20) so four Fandom calendars do not sit stale between manual runs;
    // the compensating control is the per-cycle warning naming every host, which
    // is what prompts the manual re-read.
    const refresh = await read("refresh.yml");

    const dispatch = refresh.slice(
      refresh.indexOf("workflow_dispatch:"),
      refresh.indexOf("concurrency:"),
    );
    expect(dispatch).toContain("force:");
    expect(dispatch).toContain("assume_robots_on_403:");

    // --force: guarded on its input alone, so a schedule (where it is empty)
    // can never reach it.
    expect(refresh).toMatch(/if \[ "\$FORCE" = "true" \]; then\n\s*args\+=\(--force\)/);
    expect(refresh).not.toMatch(/FORCE" = "true" \] \|\| \[ "\$EVENT_NAME"/);

    // --assume-robots-on-403: its input OR the run being a schedule.
    expect(refresh).toMatch(
      /if \[ "\$ASSUME_ROBOTS_ON_403" = "true" \] \|\| \[ "\$EVENT_NAME" = "schedule" \]; then\n\s*args\+=\(--assume-robots-on-403\)/,
    );
    expect(refresh).toContain("EVENT_NAME: ${{ github.event_name }}");
  });

  test("refresh.yml turns red on a broken source only after committing", async () => {
    // Six of seven sources failed every cycle for three days and every run
    // showed a green tick. Reporting it must not cost the sources that did work
    // their snapshot, so the health check has to be the last step.
    const refresh = await read("refresh.yml");
    const health = refresh.indexOf("Report source health");
    const commit = refresh.indexOf("Commit refreshed snapshots");
    const publish = refresh.indexOf("Publish the refreshed feed");

    expect(health).toBeGreaterThan(commit);
    expect(health).toBeGreaterThan(publish);
    expect(refresh.slice(health)).toContain("steps.refresh.outputs.broken");
    expect(refresh.slice(health)).toContain("exit 1");
  });

  test("refresh.yml publishes even when no snapshot bytes changed", async () => {
    // A 304 updates lastConfirmedAt in the bookkeeping cache without touching
    // git-tracked files. If publishing is gated on `changed == 'true'`, a cycle
    // where no wiki moved leaves the deployed feed unbuilt — and two days of
    // quiet wikis turns the live calendar stale despite green runs.
    const refresh = await read("refresh.yml");
    const publish = refresh.slice(
      refresh.indexOf("Publish the refreshed feed"),
      refresh.indexOf("Report source health"),
    );
    expect(publish).not.toContain("steps.diff.outputs.changed");
    expect(publish).toContain("inputs.dry_run != true");
  });

  test("ci.yml fails a source that parsed nothing, not one whose events ended", async () => {
    // The total-event floor is blind to one source going to zero while nine
    // others hold the number up, which shows the reader an empty calendar for
    // that game. But the old rule was `eventCount === 0`, counted after
    // expiry, so a page whose events had all merely finished failed the build
    // too. Grepping this file can only say which rule is wired up; whether it
    // is the right one is exercised in test/feed.test.ts.
    const ci = await read("ci.yml");
    expect(ci).toContain("brokenSources");
    expect(ci).not.toContain("eventCount === 0");
  });

  test("ci.yml says which empty a source's zero was", async () => {
    // Three sources can read zero and only one is a fault, so the two that are
    // not have to say so where the count is printed — an unexplained 0 in the
    // log reads as the failure the check just declined to call it. Whether the
    // rules are right is exercised in test/feed.test.ts; this only pins that
    // both are wired up.
    const ci = await read("ci.yml");
    expect(ci).toContain("staleSources");
    expect(ci).toContain("quietSources");
  });

  test("GitHub ci.yml builds with BASE_PATH and deploys to Pages", async () => {
    const githubCi = await Bun.file(
      new URL("../.github/workflows/ci.yml", import.meta.url),
    ).text();
    expect(githubCi).toContain("BASE_PATH");
    expect(githubCi).toContain("deploy-pages");
    expect(githubCi).toContain("pages:");
  });

  test("GitHub ci.yml uploads the Pages artifact in an earlier job than it deploys", async () => {
    // GitHub lists a just-finalized artifact only after a delay, and
    // deploy-pages looks once. Side by side in one job it kept losing that
    // race in November and December 2026 ("No artifacts named github-pages").
    const githubCi = await Bun.file(
      new URL("../.github/workflows/ci.yml", import.meta.url),
    ).text();
    const pagesAt = githubCi.indexOf("\n  pages:\n    name:");
    expect(pagesAt).toBeGreaterThan(0);
    const buildJob = githubCi.slice(githubCi.indexOf("\n  build:\n"), pagesAt);
    const pagesJob = githubCi.slice(pagesAt);
    expect(buildJob).toContain("uses: actions/upload-pages-artifact@");
    expect(pagesJob).not.toContain("uses: actions/upload-pages-artifact@");
    expect(pagesJob).toContain("uses: actions/deploy-pages@");
  });

  test("no test reads a live snapshot", async () => {
    // The refresh rewrites snapshots/ twice a day, so a test that reads one
    // goes red when a wiki edits its page, not when the code breaks. Pin a copy
    // under fixtures/ instead.
    const root = new URL("..", import.meta.url).pathname;
    const readers: string[] = [];
    for await (const path of new Bun.Glob("test/**/*.{ts,tsx}").scan(root)) {
      const source = await Bun.file(`${root}/${path}`).text();
      if (/(?:Bun\.file|readFile(?:Sync)?|new URL)\(\s*["'`](?:\.{1,2}\/)*snapshots\//.test(source)) {
        readers.push(path);
      }
    }
    expect(readers).toEqual([]);
  });

  test("GitHub only builds and serves and has no refresh workflow", async () => {
    const githubRefresh = Bun.file(
      new URL("../.github/workflows/refresh.yml", import.meta.url),
    );
    expect(await githubRefresh.exists()).toBe(false);
  });
});

describe("flags", () => {
  test("--dry-run makes no requests and writes nothing", async () => {
    const { opts, calls, rebuilds } = options({ dryRun: true });
    const summary = await runRefresh(opts);

    expect(calls).toHaveLength(0);
    expect(rebuilds.count).toBe(0);
    expect(summary.outcomes[0]?.result).toBe("planned");
    expect(summary.outcomes[0]?.note).toContain("would GET");
    expect(await store.read("genshin-game8-events")).toBeNull();
    expect(await store.readState("genshin-game8-events")).toMatchObject({
      lastCheckedAt: null,
    });
  });

  test("--only refreshes one source", async () => {
    const { opts, calls } = options({
      adapters: [adapter(), adapter({ id: "nte-game8-events", game: "nte" })],
      only: "nte-game8-events",
    });
    const summary = await runRefresh(opts);

    expect(calls).toHaveLength(1);
    expect(summary.outcomes).toHaveLength(1);
    expect(summary.outcomes[0]?.sourceId).toBe("nte-game8-events");
  });

  test("--only with an unknown id is a hard failure", async () => {
    const { opts, calls } = options({ only: "does-not-exist" });
    const summary = await runRefresh(opts);

    expect(calls).toHaveLength(0);
    expect(summary.hardFailure).toContain("unknown source");
  });

  test("parseArgs reads the flags", () => {
    const args = parseArgs([
      "--dry-run",
      "--only",
      "nte-game8-events",
      "--snapshots",
      "/tmp/x",
      "--no-feed",
    ]);
    expect(args).toMatchObject({
      dryRun: true,
      only: "nte-game8-events",
      root: "/tmp/x",
      rebuild: false,
    });
  });

  test("parseArgs reads --assume-robots-on-403, and it is off by default", () => {
    expect(parseArgs([]).assumeRobotsOn403).toBe(false);
    expect(parseArgs(["--assume-robots-on-403"]).assumeRobotsOn403).toBe(true);
  });

  test("parseArgs reads --force, and it is off by default", () => {
    expect(parseArgs([]).force).toBe(false);
    expect(parseArgs(["--force"]).force).toBe(true);
  });

  test("parseArgs rejects an unknown flag rather than ignoring it", () => {
    // Deliberately a flag nobody would add. This case used to be spelled
    // `--force`, which stopped testing anything the day --force was built.
    expect(() => parseArgs(["--yolo"])).toThrow("unknown flag");
  });

  test("parseArgs rejects a flag whose value is missing", () => {
    // `--only` with nothing after it used to mean "every source": the operator
    // asked for one request and would have got seven.
    expect(() => parseArgs(["--only"])).toThrow("--only requires a value");
    expect(() => parseArgs(["--only", "--dry-run"])).toThrow(
      "--only requires a value",
    );
    expect(() => parseArgs(["--snapshots"])).toThrow("--snapshots requires a value");
    expect(() => parseArgs(["--user-agent"])).toThrow(
      "--user-agent requires a value",
    );
  });
});

/**
 * The override gates ask who authorised the run, not whether a runner is
 * present. That distinction is the whole reason the workflow can offer these
 * toggles at all: a `workflow_dispatch` sets `CI=true`, so the old `isCi()`
 * check refused a human clicking "Run workflow" exactly as it refused the cron.
 *
 * What must not regress is the other half — a *schedule* must never be able to
 * assert either override, because an override on every cycle is the new default
 * with extra steps, and for the robots one a cron cannot re-read the permission
 * it would be standing on.
 */
describe("runAttendance", () => {
  test("a local shell is a person", () => {
    const a = runAttendance({});
    expect(a.attended).toBe(true);
    expect(a.attended && a.by).toBe("a local shell");
  });

  test("a scheduled run is not, and says so", () => {
    const a = runAttendance({ CI: "true", GITHUB_EVENT_NAME: "schedule" });
    expect(a.attended).toBe(false);
    expect(!a.attended && a.why).toBe("schedule");
  });

  test("a manual dispatch is a person, and names the actor", () => {
    const a = runAttendance({
      CI: "true",
      GITHUB_ACTIONS: "true",
      GITHUB_EVENT_NAME: "workflow_dispatch",
      GITHUB_ACTOR: "StereotypicalCat",
    });
    expect(a.attended).toBe(true);
    expect(a.attended && a.by).toBe("a manual dispatch by StereotypicalCat");
  });

  test("a dispatch with no actor recorded is still a person", () => {
    const a = runAttendance({ CI: "true", GITHUB_EVENT_NAME: "workflow_dispatch" });
    expect(a.attended).toBe(true);
    expect(a.attended && a.by).toBe("a manual dispatch");
  });

  test("any other runner event counts as unattended", () => {
    // Erring towards "no person" — a push- or repository_dispatch-triggered run
    // gets no overrides either, so a schedule cannot be dressed up as one.
    for (const event of ["push", "repository_dispatch", "pull_request", ""]) {
      const a = runAttendance({ CI: "true", GITHUB_EVENT_NAME: event });
      expect(`${event}: ${a.attended}`).toBe(`${event}: false`);
    }
  });

  test("GITHUB_ACTIONS alone is enough to count as a runner", () => {
    const a = runAttendance({ GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule" });
    expect(a.attended).toBe(false);
  });

  test("an empty CI variable is not a runner", () => {
    // `CI=` is how a shell unsets it in practice; treating it as a runner would
    // refuse a person their own flags.
    expect(runAttendance({ CI: "" }).attended).toBe(true);
  });
});
