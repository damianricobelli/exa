export default function usd(value: number, language: string, digits = 2) {
  return `${dollar(language)}${value.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export function dollar(language: string) {
  return language.startsWith("en") ? "$" : "US$\u00A0";
}
