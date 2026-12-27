import { alpha2ToAlpha3, getName, getNames, registerLocale } from "i18n-iso-countries/index";
import en from "i18n-iso-countries/langs/en.json";
import es from "i18n-iso-countries/langs/es.json";
import pt from "i18n-iso-countries/langs/pt.json";

registerLocale(en);
registerLocale(es);
registerLocale(pt);

const cache = new Map<string, { label: string; value: string }[]>();

export default function countryName(code: string, language: string) {
  return getName(code, locale(language));
}

export function countryOptions(language: string) {
  const key = locale(language);
  const cached = cache.get(key);
  if (cached) return cached;
  const options = Object.entries(getNames(key))
    .flatMap(([alpha2, label]) => {
      const value = alpha2ToAlpha3(alpha2);
      return value ? [{ label, value }] : [];
    })
    .sort((a, b) => a.label.localeCompare(b.label, key));
  cache.set(key, options);
  return options;
}

function locale(language: string) {
  return language.split("-")[0] ?? "en";
}
