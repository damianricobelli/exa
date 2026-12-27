import type es from "./es.json";

declare module "i18next" {
  type CustomTypeOptions = {
    keySeparator: false;
    nsSeparator: false;
    resources: { translation: typeof es };
  };
}
