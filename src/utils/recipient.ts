import { safeParse } from "valibot";

import { chainTypeOf, receiverSchema } from "./lifi";
import { isDestination, offrampCurrencies } from "./offramp";
import { parseBRCode } from "./pix";

import type { TFunction } from "i18next";

export default function recipient(input: string, t: TFunction) {
  const value = input.trim();
  const compact = value.replaceAll(/[\s-]/g, "");
  if (/^0x/i.test(value)) {
    if (!/^0x[\da-f]*$/i.test(value)) {
      return { problem: t("A 0x address only has numbers and letters from A to F.") };
    }
    if (value.length < 42) return { hint: t("{{count}} characters to go.", { count: 42 - value.length }) };
    if (value.length === 66) return { problem: t("This is a transaction code, not an address.") };
    if (value.length > 42) {
      return { problem: t("There are {{count}} extra characters.", { count: value.length - 42 }) };
    }
  }
  const chainType = chainTypeOf(value);
  if (chainType) {
    const parsed = safeParse(receiverSchema(chainType), value);
    return { crypto: { address: parsed.success ? parsed.output : value, chainType } };
  }
  if (/^0x/i.test(value)) return { problem: t("This address isn't valid. Check how it's written.") };
  if (/\.eth$/i.test(value)) return { name: value };
  const code = compact.startsWith("000201") ? parseBRCode(value) : undefined;
  if (code) return { code };
  const banks = offrampCurrencies.filter((currency) => isDestination(value, currency));
  if (/^\d+$/.test(compact)) {
    if (isClabe(compact)) return { banks, form: { currency: "MXN" as const, value: compact } };
    if (compact.length > 22) return { problem: t("Too many numbers. A CBU or CVU has 22.") };
    if (banks.length === 0 && compact.length > 10) {
      return { hint: t("A CBU or CVU has 22 numbers. You have {{digits}}.", { digits: compact.length }) };
    }
    return { banks };
  }
  if (/^[a-z]{2}\d{2}[\da-z]+$/i.test(compact)) {
    if (isIban(compact)) return { form: { currency: "EUR" as const, value: compact.toUpperCase() } };
    if (compact.length > 21) return { problem: t("This IBAN isn't valid. Check the numbers.") };
    if (banks.length === 0) return { hint: t("Keep going until the IBAN is complete.") };
  }
  if (banks.length > 0) return { banks, name: value.includes(".") && !value.includes("@") ? value : undefined };
  if (value.length > 20 && !value.includes(" ")) {
    return { problem: t("We don't recognize this. Try an alias, CVU, IBAN, PIX or crypto address.") };
  }
  return {
    hint:
      /\p{L}/u.test(value) && /[^\w.@+-]/.test(value)
        ? t("We don't recognize this. Try an alias, CVU, IBAN, PIX or crypto address.")
        : undefined,
    name: /^\S[^\s.]*\.\S+$/.test(value) && !value.includes("@") ? value : undefined,
  };
}

function isIban(value: string) {
  if (!/^[A-Z]{2}\d{2}[\dA-Z]{11,30}$/i.test(value)) return false;
  const digits = `${value.slice(4)}${value.slice(0, 4)}`.replaceAll(/[a-z]/gi, (letter) =>
    String(Number.parseInt(letter, 36)),
  );
  return BigInt(digits) % 97n === 1n;
}

function isClabe(value: string) {
  if (!/^\d{18}$/.test(value)) return false;
  const sum = Array.from(value.slice(0, 17), Number).reduce(
    (total, digit, index) => total + ((digit * ([3, 7, 1][index % 3] ?? 0)) % 10),
    0,
  );
  return (10 - (sum % 10)) % 10 === Number(value[17]);
}
