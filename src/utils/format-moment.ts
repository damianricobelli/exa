import formatDate from "./format-date";

export default function formatMoment(timestamp: number | string, language: string) {
  return `${formatDate(timestamp, language, { month: "long", day: "numeric" })}, ${formatDate(timestamp, language, {
    hour: "2-digit",
    minute: "2-digit",
    ...(!language.startsWith("en") && { hourCycle: "h23" as const }),
  })}`;
}
