import { initReactI18next } from "react-i18next";

import { getLocales } from "expo-localization";

import i18next from "i18next";

import en from "./en.json";
import e2e from "../utils/e2e";

const loaders: Record<string, () => Promise<{ default: object }>> = {
  es: () => import("./es.json"),
  "es-AR": () => import("./es-AR.json"),
  pt: () => import("./pt.json"),
};
const voseo = new Set(["AR", "CR", "GT", "HN", "NI", "PY", "SV", "UY"]);

export default i18next
  .use(initReactI18next)
  .use({ type: "languageDetector", detect: () => getLocales()[0].languageTag })
  .use({
    type: "backend",
    read: async (language: string, _namespace: string) => {
      const loaded = await loaders[language]?.();
      return loaded?.default ?? {};
    },
  })
  .init({
    load: "currentOnly",
    fallbackLng: (code) => {
      const [language, region] = code.split("-");
      if (language === "es" && region && voseo.has(region)) return ["es-AR", "es", "en"];
      if (language === "es") return ["es", "en"];
      if (language === "pt") return ["pt", "en"];
      return ["en"];
    },
    partialBundledLanguages: true,
    resources: { en: { translation: en } },
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
    react: {
      transDefaultProps: { tOptions: { interpolation: { escapeValue: true } }, shouldUnescape: true },
      useSuspense: false,
    },
    saveMissing: __DEV__ || e2e,
    missingKeyHandler: (languages, _namespace, key) => {
      if (languages[0] !== "en") console.error("missing translation", languages.join(","), key); // eslint-disable-line no-console -- keys are the english copy
    },
  });
