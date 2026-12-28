import { Platform } from "react-native";

import { ctx } from "expo-router/_ctx";

import reportError from "./report-error";

export default function reveal(segments: string[] = []) {
  if (Platform.OS !== "web") return;
  const loader = document.querySelector("#app-loader");
  const root = document.querySelector("#root");
  if (!(loader instanceof HTMLElement) || !(root instanceof HTMLElement)) return;
  let frame: number | undefined;
  let cancelled = false;
  const names = new Set(
    segments.flatMap((_, index) => {
      const path = `./${segments.slice(0, index + 1).join("/")}`;
      return index === segments.length - 1
        ? [`${path}.tsx`, `${path}/_layout.tsx`, `${path}/index.tsx`]
        : [`${path}/_layout.tsx`];
    }),
  );
  Promise.all(
    ctx
      .keys()
      .filter((key) => names.has(key))
      .map((key) => Promise.resolve(ctx(key))),
  )
    .catch(reportError)
    .finally(() => {
      if (cancelled) return;
      const limit = performance.now() + 8000;
      const show = () => {
        if (performance.now() < limit && navigator.onLine && root.querySelector("#page-loading")) {
          frame = requestAnimationFrame(show);
          return;
        }
        root.style.visibility = "visible";
        loader.remove();
      };
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(show);
      });
    })
    .catch(reportError);
  return () => {
    cancelled = true;
    if (frame !== undefined) cancelAnimationFrame(frame);
  };
}
