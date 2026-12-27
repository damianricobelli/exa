import type { TFunction } from "i18next";

export default function waitOf(unlock: bigint, now: number, t: TFunction) {
  const left = Math.ceil(Number(unlock) - now / 1000);
  if (left > 0) {
    const [hours, minutes, seconds] = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60];
    const tail = String(seconds).padStart(2, "0");
    const text = hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${tail}` : `${minutes}:${tail}`;
    return { late: false, left, text };
  }
  const late = left < -60;
  return { late, left: 0, text: late ? t("Delayed") : t("Processing") };
}
