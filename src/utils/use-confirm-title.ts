import { useTranslation } from "react-i18next";

import { useQuery } from "@tanstack/react-query";

import type { AuthMethod } from "./query-client";

export default function useConfirmTitle() {
  const { t } = useTranslation();
  const { data: method } = useQuery<AuthMethod>({ queryKey: ["method"] });
  return method === "siwe" ? t("Confirm in your wallet") : t("Confirm with your passkey");
}
