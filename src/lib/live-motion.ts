import { useSyncExternalStore } from "react";

/** Whether the faces may move at all: the window is focused and its page is visible. A background window's animations
 * are paused rather than throttled by the browser, so nine faces on a sidebar cost nothing while the person is
 * elsewhere. */
let active = true;
let installed = false;
const listeners = new Set<() => void>();

function read(): boolean {
  if (typeof document === "undefined") return true;
  if (document.visibilityState === "hidden") return false;
  try {
    return typeof document.hasFocus === "function" ? document.hasFocus() : true;
  } catch {
    return true;
  }
}

function update(): void {
  const next = read();
  if (next === active) return;
  active = next;
  for (const listener of listeners) listener();
}

function install(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  active = read();
  window.addEventListener("focus", update);
  window.addEventListener("blur", update);
  document.addEventListener("visibilitychange", update);
}

export function subscribeLiveMotion(listener: () => void): () => void {
  install();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function liveMotionActive(): boolean {
  install();
  return active;
}

export function useLiveMotion(): boolean {
  return useSyncExternalStore(subscribeLiveMotion, liveMotionActive, () => true);
}
