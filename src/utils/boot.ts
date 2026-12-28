import { Platform } from "react-native";

import { literal, object, optional, parse, parseJson, pipe, safeParse, string, union } from "valibot";

import reportError from "./report-error";

export default function boot(change: { account?: "business" | "personal"; theme?: "dark" | "light" }) {
  if (Platform.OS !== "web") return;
  try {
    const stored = safeParse(Boot, localStorage.getItem("boot"));
    localStorage.setItem("boot", JSON.stringify(parse(Stored, { ...(stored.success && stored.output), ...change })));
  } catch (error) {
    reportError(error);
  }
}

export function remembered() {
  if (Platform.OS !== "web") return;
  try {
    const stored = safeParse(Boot, localStorage.getItem("boot"));
    return stored.success ? stored.output.account : undefined;
  } catch (error) {
    reportError(error);
  }
}

const Stored = object({
  account: optional(union([literal("business"), literal("personal")])),
  theme: optional(union([literal("dark"), literal("light")])),
});
const Boot = pipe(string(), parseJson(), Stored);
