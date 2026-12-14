import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Whether a newer build of the app is sitting on the device, and how to take it.
 *
 * The service worker serves the shell cache-first (PRD F10), which is what makes
 * this app work on a train — and also what makes a deploy invisible. Someone who
 * leaves the tab open for a week keeps running the bundle they first loaded: a
 * new game, a fixed parser or a corrected date reaches their device and then sits
 * there, with nothing anywhere saying why the app looks unchanged. That is the
 * same class of failure as presenting stale events as current.
 *
 * So the deal is: the worker installs quietly and waits, this hook notices it
 * waiting, and the reader decides when to lose their scroll position. Nothing
 * they have marked, typed or ticked lives in the bundle — it is all in
 * localStorage — so reloading costs them nothing but the scroll, and dismissing
 * costs them nothing at all, because the offer comes back on the next load.
 */

/** What a page sends a waiting worker to ask it to take over. Matches sw.js. */
export const SKIP_WAITING = "skip-waiting";

/** How often an open page asks the server whether a newer build exists. */
export const CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Is there a new version waiting *for this page*?
 *
 * A worker that finished installing with no controller in charge is a first
 * install, not an update: nothing is being replaced, the reader is already
 * looking at the newest thing there is, and telling them a new version is
 * available would be a lie on their first visit.
 */
export function isUpdateReady(
  registration: { waiting: object | null },
  hasController: boolean,
): boolean {
  return registration.waiting !== null && hasController;
}

/**
 * Whether enough time has passed to ask again.
 *
 * Hourly, against our own origin — not a source wiki, so § Scraping conduct is
 * not in play. The feed itself refreshes twice a day, so anything faster would
 * be asking a question that cannot have a new answer.
 */
export function dueForCheck(
  lastCheckedMs: number,
  nowMs: number,
  intervalMs = CHECK_INTERVAL_MS,
): boolean {
  return nowMs - lastCheckedMs >= intervalMs;
}

export interface AppUpdate {
  /** A newer version is installed, and the reader has not waved it away. */
  available: boolean;
  /** The reader asked for it; the reload is in flight. */
  applying: boolean;
  apply: () => void;
  dismiss: () => void;
}

/**
 * Reload into the newest build there is — the could-not-open screen's Try again.
 *
 * That screen replaces the whole app, so the update notice above never renders
 * on it, and a plain reload does not release a waiting worker: a reader whose
 * old bundle could not read a newer feed got the same bundle back on every
 * Try again (2026-12-14). So ask the server for a newer worker, hand over to
 * one that is waiting or installing, and reload once it controls the page. With
 * nothing newer, or no worker at all, it is the plain reload it always was.
 */
export async function reloadNewestApp(
  container: ServiceWorkerContainer | undefined = "serviceWorker" in navigator
    ? navigator.serviceWorker
    : undefined,
  reload: () => void = () => location.reload(),
  later: (fn: () => void, ms: number) => unknown = setTimeout,
): Promise<void> {
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    reload();
  };
  try {
    const reg = await container?.getRegistration();
    if (container !== undefined && reg !== undefined) {
      await reg.update().catch(() => {});
      const worker = reg.waiting ?? reg.installing;
      if (worker !== null && container.controller !== null) {
        container.addEventListener("controllerchange", once, { once: true });
        const tell = () => worker.postMessage({ type: SKIP_WAITING });
        if (worker.state === "installed") tell();
        else
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed") tell();
          });
        // As in apply(): a handover that never lands still reloads.
        later(once, 5000);
        return;
      }
    }
  } catch {
    // A worker we cannot talk to is no reason to leave the button dead.
  }
  once();
}

/**
 * Is a new worker taking control of this page an update worth offering?
 *
 * The worker takes over on install (sw.js) rather than waiting, so a working
 * tab learns of a deploy from `controllerchange`, not from a waiting worker.
 * The first worker claiming a page that had none is a first install: nothing
 * is being replaced, so nothing is offered.
 */
export function takeoverIsUpdate(hadControllerAtLoad: boolean): boolean {
  return hadControllerAtLoad;
}

/**
 * On the could-not-open screen, reload as soon as a newer version takes over.
 *
 * This is the only reload the app makes unasked, and only from a page with
 * nothing on it to lose (owner: reload only when stuck, 2026-12-14). It also
 * keeps asking the server for a newer worker, so a deploy that fixes the cause
 * reaches the screen without the reader doing anything. Returns the cleanup.
 */
export function reloadWhenNewVersionArrives(
  container: ServiceWorkerContainer | undefined = "serviceWorker" in navigator
    ? navigator.serviceWorker
    : undefined,
  reload: () => void = () => location.reload(),
): () => void {
  if (container === undefined) return () => {};
  let done = false;
  const onChange = () => {
    if (done) return;
    done = true;
    reload();
  };
  container.addEventListener("controllerchange", onChange);
  // Ask now, every quarter hour, and whenever the tab comes back into view: a
  // stuck tab left open in the background then mends itself by the time the
  // reader looks at it again. Our own origin, so § Scraping conduct is not in
  // play; the cadence only bounds how long a fixed deploy takes to arrive.
  const check = () =>
    void container
      .getRegistration()
      .then((reg) => reg?.update())
      .catch(() => {});
  // Only a document that can actually be listened to; a stub has none of it.
  const doc =
    typeof globalThis.document?.addEventListener === "function"
      ? globalThis.document
      : undefined;
  const onVisible = () => {
    if (doc?.visibilityState === "visible") check();
  };
  check();
  const timer = setInterval(check, 15 * 60 * 1000);
  doc?.addEventListener("visibilitychange", onVisible);
  return () => {
    clearInterval(timer);
    doc?.removeEventListener("visibilitychange", onVisible);
    container.removeEventListener("controllerchange", onChange);
  };
}

export function useAppUpdate(): AppUpdate {
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [applying, setApplying] = useState(false);
  /** The worker the Reload button is wired to. */
  const waiting = useRef<ServiceWorker | null>(null);
  const reloaded = useRef(false);
  /** A newer worker already controls this page; Reload needs no handshake. */
  const takenOver = useRef(false);

  const reload = useCallback(() => {
    if (reloaded.current) return;
    reloaded.current = true;
    location.reload();
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (!location.protocol.startsWith("http")) return;

    let stopped = false;
    // A working tab is never reloaded under the reader: a worker that took
    // over (sw.js no longer waits) is offered, like a waiting one was.
    const hadController = navigator.serviceWorker.controller !== null;
    const onTakeover = () => {
      if (stopped || !takeoverIsUpdate(hadController)) return;
      takenOver.current = true;
      setDismissed(false);
      setReady(true);
    };
    navigator.serviceWorker.addEventListener("controllerchange", onTakeover);
    let registration: ServiceWorkerRegistration | null = null;
    let lastChecked = Date.now();

    const offer = (worker: ServiceWorker | null) => {
      if (stopped || worker === null) return;
      if (!isUpdateReady({ waiting: worker }, navigator.serviceWorker.controller !== null)) return;
      if (waiting.current === worker) return;
      waiting.current = worker;
      // A second, different version arriving re-opens an offer the reader
      // dismissed: they declined *that* build, not every future one.
      setDismissed(false);
      setReady(true);
    };

    const watch = (worker: ServiceWorker) => {
      const onState = () => {
        if (worker.state === "installed") offer(worker);
        // Superseded, or it failed to install. Drop the offer rather than
        // leaving a Reload button wired to a worker that can never take over.
        if (worker.state === "redundant" && waiting.current === worker) {
          waiting.current = null;
          setReady(false);
        }
      };
      worker.addEventListener("statechange", onState);
    };

    const check = () => {
      lastChecked = Date.now();
      // A failure here is a reader who is offline or a server that is down.
      // Both are normal and neither is worth a word on screen.
      void registration?.update().catch(() => {});
    };

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (!dueForCheck(lastChecked, Date.now())) return;
      check();
    };

    const timer = setInterval(() => {
      if (dueForCheck(lastChecked, Date.now())) check();
    }, CHECK_INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisible);

    // `ready` rather than registering here: main.tsx registers after load so the
    // worker never delays first paint, and this resolves once that has happened.
    void navigator.serviceWorker.ready.then((reg) => {
      if (stopped) return;
      registration = reg;
      // A worker that finished installing during an earlier visit is already
      // waiting when this page loads — a reload does not release it. Without
      // this the reader is never told about a version already on their device.
      offer(reg.waiting);
      if (reg.installing !== null) watch(reg.installing);
      reg.addEventListener("updatefound", () => {
        if (reg.installing !== null) watch(reg.installing);
      });
    });

    return () => {
      stopped = true;
      navigator.serviceWorker.removeEventListener("controllerchange", onTakeover);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const apply = useCallback(() => {
    const worker = waiting.current;
    if (worker === null) {
      if (!takenOver.current) return;
      setApplying(true);
      reload();
      return;
    }
    setApplying(true);
    // Reload when the new worker takes over, not when the message is sent:
    // reloading first would re-run the old bundle, because a plain reload does
    // not release a waiting worker.
    navigator.serviceWorker.addEventListener("controllerchange", reload, {
      once: true,
    });
    worker.postMessage({ type: SKIP_WAITING });
    // Belt and braces: if the handover never lands, reload anyway rather than
    // leaving a button that visibly did nothing. Worst case they get the same
    // version back and the notice returns, which is honest.
    setTimeout(reload, 3000);
  }, [reload]);

  return {
    available: ready && !dismissed,
    applying,
    apply,
    dismiss: () => setDismissed(true),
  };
}
