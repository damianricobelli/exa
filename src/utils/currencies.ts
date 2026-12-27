import { picklist, safeParse } from "valibot";

import type { ParseKeys } from "i18next";

export const currencies = {
  ARS: {
    name: "Argentine Pesos",
    shortName: "Pesos",
    account: "Account in pesos",
    country: "Argentina",
    emoji: "🇦🇷",
    symbol: "$",
  },
  BRL: {
    name: "Brazilian Real",
    shortName: "Reals",
    account: "Account in reais",
    country: "Brazil",
    emoji: "🇧🇷",
    symbol: "R$",
  },
  COP: {
    name: "Colombian Pesos",
    shortName: "Colombian pesos",
    account: "Account in Colombian pesos",
    country: "Colombia",
    emoji: "🇨🇴",
    symbol: "COL$",
  },
  EUR: { name: "Euros", shortName: "Euros", account: "Account in euros", country: "Europe", emoji: "🇪🇺", symbol: "€" },
  GBP: {
    name: "British Pounds",
    shortName: "Pounds",
    account: "Account in pounds",
    country: "United Kingdom",
    emoji: "🇬🇧",
    symbol: "£",
  },
  MXN: {
    name: "Mexican Pesos",
    shortName: "Mexican pesos",
    account: "Account in Mexican pesos",
    country: "Mexico",
    emoji: "🇲🇽",
    symbol: "MX$",
  },
  USD: {
    name: "US Dollars",
    shortName: "Dollars",
    account: "Account in dollars",
    country: "United States",
    emoji: "🇺🇸",
    symbol: "$",
  },
} as const;

export const bridgeFiatCurrencies = ["BRL", "EUR", "GBP", "MXN", "USD"] as const;

export const bridgeMethods: Partial<Record<Currency, ParseKeys>> = {
  USD: "ACH or WIRE",
  EUR: "SEPA",
  GBP: "Faster Payments",
  MXN: "SPEI",
  BRL: "PIX",
};

const order = ["ARS", "USD", "EUR", "BRL", "GBP", "MXN", "COP"];

export function byCurrency(a: string, b: string) {
  return order.indexOf(a) - order.indexOf(b);
}

export type Currency = keyof typeof currencies;

export const CurrencySchema = picklist(Object.keys(currencies) as [Currency, ...Currency[]]);

export function isValidCurrency(value: unknown): value is Currency {
  return safeParse(CurrencySchema, value).success;
}

export function getSymbol(currency: string): string {
  return isValidCurrency(currency) ? currencies[currency].symbol : currency;
}

export const fees = {
  manteca: {
    transfer: {
      fee: "0%-2%",
    },
  },
  bridge: {
    ACH: {
      fee: "0.4%",
      creation: "$1",
      maintenance: "$2",
    },
    WIRE: {
      fee: "1%",
      creation: "$1",
      maintenance: "$2",
    },
    SEPA: {
      // cspell:ignore sepa
      fee: "0.7%",
      creation: "$2",
      maintenance: "$2",
    },

    SPEI: {
      // cspell:ignore spei
      fee: "1%",
      creation: "~$1.5 (30 MXN)",
      maintenance: "~$1.5 (30 MXN)",
    },
    "Faster Payments": {
      fee: "1%",
      creation: "~$2 (1.5 GBP)",
      maintenance: "~$2 (1.5 GBP)",
    },
    PIX: {
      fee: "0.5%",
      creation: "$30 reais", // cspell:ignore reais
      maintenance: "$30 reais",
    },
  },
};

export const bridgeRails = {
  ach: { label: "ACH", fee: fees.bridge.ACH.fee, time: "1-2 business days" },
  wire: { label: "Wire", fee: fees.bridge.WIRE.fee, time: "Same business day" },
} as const;

export function bridgeFee(currency?: string): string {
  if (currency === "USD") return fees.bridge.ACH.fee;
  if (!currency || !(currency in bridgeMethods)) return "";
  const method = bridgeMethods[currency as Currency];
  return method && method in fees.bridge ? fees.bridge[method as keyof typeof fees.bridge].fee : "";
}

export function bridgeTime(currency: string, rail?: keyof typeof bridgeRails): ParseKeys {
  if (rail) return bridgeRails[rail].time;
  return currency === "BRL" ? "Instant" : "2 business days";
}
