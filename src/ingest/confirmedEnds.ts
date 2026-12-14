import { z } from "zod";
import type { GachaEvent } from "../shared/schema.ts";

/**
 * Ends the repository owner read in the game, for events whose only source
 * prints a date and no time (owner, 2026-12-14).
 *
 * Held to the bar `ROUTINES` is: the best page there is, the day it was read,
 * and a note saying what was seen in game. And narrower than a routine, because
 * it overrides a source rather than adding beside one:
 *
 * - It applies only while the source still prints `sourceDay` at day precision.
 *   Once the source moves the date or states a time of its own, the correction
 *   stands down and the build says so: a stale hand-kept figure must never
 *   outrank a fresher page.
 * - It writes only the end. `id` and `startsAt` are a reader's localStorage key
 *   (AGENTS.md § Event IDs are localStorage keys).
 * - The instant is the same on every server; an end that differs by region
 *   does not belong here.
 */
export const ConfirmedEndSchema = z.object({
  /** The event's ID as the feed publishes it (or one the merge folded in). */
  id: z.string().min(1),
  /** The day the source prints, `YYYY-MM-DD`: the correction holds only while it does. */
  sourceDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** The instant, ISO UTC with seconds. */
  endsAt: z.string().datetime(),
  /** The best page there is; the figure itself comes from the game. */
  source: z.string().url().startsWith("https://"),
  /** When it was read in game. */
  confirmed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** What was seen, and where. */
  note: z.string().min(1).max(240),
});
export type ConfirmedEnd = z.infer<typeof ConfirmedEndSchema>;

const SP_EVENTS = "https://game8.co/games/Silver-Palace/archives/649867";
// One in-game notice dates the 1.0 launch window, and the owner's timers on
// Major Cases, Curious Deduction and both Private Requests (41d 1h at 20:25 UTC
// on 2026-12-14) land inside the same hour.
const SP_LAUNCH_END = "2027-01-24T21:59:59.000Z";

export const CONFIRMED_ENDS: readonly ConfirmedEnd[] = [
  {
    id: "silverpalace:burned-to-cinders:2026-12-14",
    sourceDay: "2027-01-24",
    endsAt: SP_LAUNCH_END,
    source: SP_EVENTS,
    confirmed: "2026-12-14",
    note: "Major Cases. Its timer read 41d 1h on Europe at 20:25 UTC, 2026-12-14 (21:25–22:25 UTC); the minute is the 1.0 notice's 2027/01/25 05:59:59 UTC+8.",
  },
  {
    id: "silverpalace:the-resurrection-mystery:2026-12-14",
    sourceDay: "2027-01-24",
    endsAt: SP_LAUNCH_END,
    source: SP_EVENTS,
    confirmed: "2026-12-14",
    note: "Curious Deduction. Its timer read 41d 1h on Europe at 20:25 UTC, 2026-12-14 (21:25–22:25 UTC); the minute is the 1.0 notice's 2027/01/25 05:59:59 UTC+8.",
  },
  {
    id: "silverpalace:starlight-gleaning:2026-12-14",
    sourceDay: "2027-01-25",
    endsAt: SP_LAUNCH_END,
    source: SP_EVENTS,
    confirmed: "2026-12-14",
    note: "Gleamdrift Key draws, shown once the Equestrian skill is learned. Its timer read 41d 0h on Europe at 21:55 UTC, 2026-12-14 (21:55–22:55 UTC); the minute is the 1.0 notice's 2027/01/25 05:59:59 UTC+8.",
  },
];

/**
 * Write each confirmed end onto the event it names. After the merge and the
 * article ends, so it sees the row the feed will publish.
 */
export function applyConfirmedEnds(
  events: GachaEvent[],
  table: readonly ConfirmedEnd[],
  warn: (line: string) => void,
): GachaEvent[] {
  return events.map((event) => {
    const ids = [event.id, ...(event.mergedIds ?? [])];
    const fix = table.find((c) => ids.includes(c.id));
    if (fix === undefined) return event;
    if (event.endPrecision !== "day" || event.endsAt?.slice(0, 10) !== fix.sourceDay) {
      warn(
        `"${event.title}": confirmed end ${fix.endsAt} expects the source's ${fix.sourceDay}, ` +
          `which now reads ${event.endsAt ?? "no end"} (${event.endPrecision}); keeping the source`,
      );
      return event;
    }
    return {
      ...event,
      endsAt: fix.endsAt,
      endPrecision: "exact" as const,
      regionScoped: false,
      regionEnds: null,
    };
  });
}
