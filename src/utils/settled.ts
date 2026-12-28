import { AppState, Platform } from "react-native";

import reportError from "./report-error";

export default function settled<T>(request: () => Promise<T>, code: string, timeout?: number) {
  if (Platform.OS === "web") return request();
  const result = queue.then(() => settle(request, code, timeout));
  queue = result.catch(() => undefined);
  return result;
}

export function isStuck(error: unknown) {
  return error instanceof Error && "stuck" in error && error.stuck === true;
}

let queue: Promise<unknown> = Promise.resolve();

function settle<T>(request: () => Promise<T>, code: string, timeout?: number) {
  return new Promise<T>((resolve, reject) => {
    let grace: ReturnType<typeof setTimeout> | undefined;
    const ceiling = setTimeout(
      () => {
        end();
        reject(new Error("TimeoutError"));
      },
      Platform.OS === "ios" ? 2 * 60_000 : (timeout ?? 10 * 60_000),
    );
    const subscription =
      Platform.OS === "android"
        ? AppState.addEventListener("change", (state) => {
            clearTimeout(grace);
            if (state !== "active") return;
            grace = setTimeout(() => {
              end();
              reportError(new Error("passkey request abandoned"), {
                level: "warning",
                fingerprint: [code, "abandoned"],
              });
              reject(Object.assign(new Error("UserCancelled"), { code, abandoned: true }));
            }, 3000);
          })
        : undefined;
    function end() {
      clearTimeout(ceiling);
      clearTimeout(grace);
      subscription?.remove();
    }
    request().then(resolve, reject).finally(end);
  }).catch((error: unknown) => {
    if (!(error instanceof Error && /\bTimeoutError\b/.test(error.message))) throw error;
    reportError(new Error("passkey request expired"), { level: "warning", fingerprint: [code, "ceiling"] });
    throw Object.assign(new Error("UserCancelled"), { code, abandoned: true, stuck: Platform.OS === "ios" });
  });
}
