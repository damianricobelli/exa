import { isThisYear, isToday, isYesterday } from "date-fns";

import type { TFunction } from "i18next";

export default function formatDay(timestamp: string, language: string, t: TFunction) {
  if (isToday(timestamp)) return t("Today");
  if (isYesterday(timestamp)) return t("Yesterday");
  return new Date(timestamp).toLocaleDateString(language, {
    day: "numeric",
    month: "long",
    year: isThisYear(timestamp) ? undefined : "numeric",
  });
}
