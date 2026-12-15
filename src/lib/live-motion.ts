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

let viewportObserver: IntersectionObserver | undefined;
let observedFaces = 0;

/** One observer for all face SVGs. Offscreen faces stay in the layout but stop their animation clocks. */
export function observeFaceMotion(face: SVGSVGElement): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {};
  viewportObserver ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      (target as SVGSVGElement).toggleAttribute("data-face-offscreen", !isIntersecting);
    }
  });
  const observer = viewportObserver;
  observer.observe(face);
  observedFaces += 1;
  return () => {
    observer.unobserve(face);
    face.removeAttribute("data-face-offscreen");
    observedFaces -= 1;
    if (observedFaces === 0) {
      observer.disconnect();
      viewportObserver = undefined;
    }
  };
}
