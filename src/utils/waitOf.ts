import type { TFunction } from "i18next";

export default function waitOf(unlock: bigint, now: number, t: TFunction) {
  const left = Math.ceil(Number(unlock) - now / 1000);
  if (left > 0) return { late: false, left, text: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` };
  const late = left < -60;
  return { late, left: 0, text: late ? t("Delayed") : t("Processing") };
}
