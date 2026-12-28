import { isBase } from "./generated/chain";
import tenants from "./tenants";

export const sections = [
  { href: "/", match: /^\/$/ },
  { href: "/portfolio", match: /^\/(portfolio|explore|asset|swaps)/ },
  { href: "/transfer", match: /^\/(transfer|send-funds|add-funds|qr)/ },
  { href: "/card", match: /^\/(card$|next-purchases)/ },
  { href: "/pay-mode", match: /^\/(pay|statement|loan)/ },
  { href: "/activity", match: /^\/(activity|pending-proposals)/ },
  { href: "/help", match: /^\/help/ },
  { href: "/settings", match: /^\/(settings|identity|access|card-limits|currency|benefits|business|companies)/ },
] as const satisfies readonly { href: `/${string}`; match: RegExp }[];

export const voseo = ["AR", "CR", "GT", "HN", "NI", "PY", "SV", "UY"];

export const bootScript = String.raw`(() => {
  const root = document.documentElement;
  const tenant = ${JSON.stringify(Object.keys(tenants))}.includes(location.origin);
  const path = location.pathname.replace(/(.)\/+$/, "$1");
  const [language, region] = (navigator.languages[0] || navigator.language).split("-");
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem("boot"));
  } catch {}
  const account = stored?.account === "business" || stored?.account === "personal" ? stored.account : undefined;
  const section = ${JSON.stringify(sections.map(({ href, match }) => [href, match.source]))}.find(([, match]) => new RegExp(match).test(path))?.[0];
  if (${String(isBase)} && !tenant) root.classList.add("base");
  else if (stored?.theme === "dark" || stored?.theme === "light") root.classList.add(stored.theme);
  root.dataset.boot = account ? "app" : "door";
  root.dataset.bootAccount = account ?? (tenant ? "business" : "personal");
  root.dataset.bootApple = /Mac|iPhone|iPad/.test(navigator.userAgent);
  root.dataset.bootLanguage =
    language === "es" ? (${JSON.stringify(voseo)}.includes(region) ? "es-AR" : "es") : language === "pt" ? "pt" : "en";
  root.dataset.bootPage = path === "/passkeys" || path === section ? path : "";
  root.dataset.bootSection = section ?? "";
})();`;
