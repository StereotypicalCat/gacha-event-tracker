import type { SourceHealth } from "../../shared/feed.ts";

/** Display name and homepage for a source host. */
const SITES: Record<string, { name: string; url: string }> = {
  "game8.co": { name: "Game8", url: "https://game8.co" },
  "endfield.wiki.gg": { name: "wiki.gg", url: "https://wiki.gg" },
};

export function siteFor(url: string): { name: string; url: string } {
  try {
    const host = new URL(url).host;
    return SITES[host] ?? { name: host, url: `https://${host}` };
  } catch {
    return { name: url, url };
  }
}

export type SourceRole = "Banner schedule" | "Battle pass schedule" | "Event schedule";

/**
 * What a source's schedule lists, read off its id.
 *
 * A game can have two sources on one site — ZZZ's Fandom event page and its
 * New Eridu City Fund page, Silver Palace's Game8 events and banners — and the
 * host alone printed the same name twice on Data & sources (2026-12-14). The
 * id is the only thing the feed carries that names the page's job.
 */
export function sourceRole(sourceId: string): SourceRole {
  if (/banner/i.test(sourceId)) return "Banner schedule";
  if (/pass|version|nameless|fund|mira-journey/i.test(sourceId))
    return "Battle pass schedule";
  return "Event schedule";
}

/** `Game8 · Banner schedule`: the site and the schedule's job, never the bare host twice. */
export function sourceLabel(s: Pick<SourceHealth, "sourceId" | "url">): string {
  return `${siteFor(s.url).name} · ${sourceRole(s.sourceId)}`;
}

/**
 * The page a person reads, for a source we fetch through MediaWiki's API.
 *
 * Fandom sources are fetched as `api.php?action=parse&page=<Title>`, which is
 * raw JSON in a browser. "Check source page" must open the article the editors
 * maintain, at `/wiki/<Title>`. Anything else is returned untouched.
 */
export function humanSourceUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  const page = parsed.searchParams.get("page");
  if (!parsed.pathname.endsWith("/api.php") || parsed.searchParams.get("action") !== "parse" || !page)
    return url;
  const path = encodeURIComponent(page.replace(/ /g, "_")).replace(/%2F/g, "/");
  return new URL(`/wiki/${path}`, parsed.origin).toString();
}

/**
 * One line on what the source holds at the last build.
 *
 * `eventCount` counts rows that had not ended when the feed was built, and
 * `parsedCount` every row the page yields, so a page the site has stopped
 * updating says so here rather than looking like a healthy source.
 */
export function sourceCountLine(s: SourceHealth): string {
  if (s.eventCount === 0) {
    if (s.statesNoEvents) return "The page lists no current events";
    if (s.parsedCount !== null && s.parsedCount > 0)
      return `No current events — all ${s.parsedCount} on the page have ended`;
    return "No current events";
  }
  const role = sourceRole(s.sourceId);
  const noun = role === "Banner schedule" ? "banner" : role === "Battle pass schedule" ? "pass" : "event";
  return `${s.eventCount} current or upcoming ${noun}${s.eventCount === 1 ? "" : noun === "pass" ? "es" : "s"}`;
}
