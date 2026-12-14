import { describe, expect, test } from "bun:test";
import { reloadNewestApp, SKIP_WAITING } from "../src/client/state/useAppUpdate.ts";

/**
 * "Try again" on the could-not-open screen.
 *
 * That screen replaces the whole app, so the update notice never shows on it —
 * and a plain reload does not release a waiting service worker. A reader whose
 * old bundle could not read a new feed (2026-12-14) pressed Try again and got
 * the same old bundle back, every time, until every tab was closed. Try again
 * now hands over to a newer build when one is on the device or on the server.
 */
type Listener = () => void;
function fakeWorker(state: string) {
  const posted: unknown[] = [];
  const listeners: Listener[] = [];
  const worker = {
    state,
    posted,
    postMessage: (m: unknown) => posted.push(m),
    addEventListener: (_: string, l: Listener) => listeners.push(l),
    become(next: string) {
      worker.state = next;
      for (const l of listeners) l();
    },
  };
  return worker;
}
function fakeContainer(reg: object | undefined, controller: object | null = {}) {
  const listeners: Listener[] = [];
  return {
    controller,
    getRegistration: async () => reg,
    addEventListener: (_: string, l: Listener) => listeners.push(l),
    takeOver: () => listeners.forEach((l) => l()),
  };
}
const harness = () => {
  let reloads = 0;
  const timers: Listener[] = [];
  return {
    reload: () => void reloads++,
    later: (fn: Listener) => void timers.push(fn),
    get reloads() {
      return reloads;
    },
    fireTimers: () => timers.forEach((t) => t()),
  };
};

describe("Try again takes the newest build", () => {
  test("a waiting worker is told to take over, and the page reloads when it has", async () => {
    const waiting = fakeWorker("installed");
    let updated = 0;
    const sw = fakeContainer({ waiting, installing: null, update: async () => void updated++ });
    const h = harness();
    await reloadNewestApp(sw as never, h.reload, h.later);
    expect(updated).toBe(1);
    expect(waiting.posted).toEqual([{ type: SKIP_WAITING }]);
    expect(h.reloads).toBe(0);
    sw.takeOver();
    expect(h.reloads).toBe(1);
    h.fireTimers();
    expect(h.reloads).toBe(1);
  });

  test("a worker still installing is told once it has installed", async () => {
    const installing = fakeWorker("installing");
    const sw = fakeContainer({ waiting: null, installing, update: async () => {} });
    const h = harness();
    await reloadNewestApp(sw as never, h.reload, h.later);
    expect(installing.posted).toEqual([]);
    installing.become("installed");
    expect(installing.posted).toEqual([{ type: SKIP_WAITING }]);
  });

  test("reloads anyway if the handover never lands", async () => {
    const sw = fakeContainer({ waiting: fakeWorker("installed"), installing: null, update: async () => {} });
    const h = harness();
    await reloadNewestApp(sw as never, h.reload, h.later);
    h.fireTimers();
    expect(h.reloads).toBe(1);
  });

  test("with nothing newer, or no worker at all, it is a plain reload", async () => {
    for (const sw of [
      fakeContainer({ waiting: null, installing: null, update: async () => {} }),
      fakeContainer(undefined),
      fakeContainer({ waiting: null, installing: null, update: async () => { throw new Error("offline"); } }),
      undefined,
    ]) {
      const h = harness();
      await reloadNewestApp(sw as never, h.reload, h.later);
      expect(h.reloads).toBe(1);
    }
  });
});
