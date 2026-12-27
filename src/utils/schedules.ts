import { queryOptions } from "@tanstack/react-query";

import { listSchedules, type Schedule } from "./server";

import type { TFunction } from "i18next";

export const schedulesOptions = queryOptions({
  queryKey: ["schedules"],
  queryFn: listSchedules,
  select: (schedules) => schedules.toSorted((a, b) => Number(!!b.dueAt) - Number(!!a.dueAt)),
});

export function days(from = new Date()) {
  const { day, month, year } = { day: from.getDate(), month: from.getMonth(), year: from.getFullYear() };
  return [
    ...new Set([
      morning(year, month, day + 1),
      morning(year, month, day + ((8 - from.getDay()) % 7 || 7)),
      ...[morning(year, month + 1, 1), morning(year, month + (day < 15 ? 0 : 1), 15)].sort((a, b) => a - b),
    ]),
  ].map((at) => new Date(at).toISOString());
}

export function dayLabel(at: string, t: TFunction, language: string) {
  const date = new Date(at);
  const today = new Date();
  const away = Math.round(
    (morning(date.getFullYear(), date.getMonth(), date.getDate()) -
      morning(today.getFullYear(), today.getMonth(), today.getDate())) /
      86_400_000,
  );
  if (away === 0) return t("Today");
  if (away === 1) return t("Tomorrow");
  return away > 1 && away <= 7 && date.getDay() === 1
    ? t("On {{weekday}}", { weekday: new Intl.DateTimeFormat(language, { weekday: "long" }).format(date) })
    : t("On {{date}}", { date: new Intl.DateTimeFormat(language, { day: "numeric", month: "long" }).format(date) });
}

export function whenLabel({ frequency, nextAt }: When, t: TFunction, language: string) {
  const day = dayLabel(nextAt, t, language);
  if (!frequency) return day;
  return frequency === "weekly" ? t("{{day}}, every week", { day }) : t("{{day}}, every month", { day });
}

export type When = Pick<Schedule, "frequency" | "nextAt">;

function morning(year: number, month: number, day: number) {
  return new Date(year, month, day, 10).getTime();
}
