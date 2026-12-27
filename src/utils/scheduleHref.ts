import type { Href } from "expo-router";

import type { Schedule } from "./server";

export default function scheduleHref({ id, kind, params: { destination, ...params } }: Schedule): Href {
  if (kind === "crypto") return { pathname: "/send-funds/confirm", params: { ...params, scheduled: id } };
  return {
    pathname: destination ? "/send-funds/offramp-review" : "/send-funds/review",
    params: { ...params, scheduled: id },
  };
}
