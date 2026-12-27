import { enUS } from "date-fns/locale/en-US";
import { es } from "date-fns/locale/es";
import { ptBR } from "date-fns/locale/pt-BR";
import i18next from "i18next";

import type { Locale } from "date-fns/locale";

const locales: Record<string, Locale> = { es, pt: ptBR };

export default function date() {
  return locales[(i18next.resolvedLanguage ?? i18next.language).split("-")[0] ?? "en"] ?? enUS;
}
