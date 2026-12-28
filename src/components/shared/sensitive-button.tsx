import React from "react";
import { useTranslation } from "react-i18next";

import { useQuery } from "@tanstack/react-query";

import IconButton from "./icon-button";
import { Eye } from "../../generated/icons/eye";
import { EyeOff } from "../../generated/icons/eye-off";
import queryClient from "../../utils/query-client";

export default function SensitiveButton() {
  const { t } = useTranslation();
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  return (
    <IconButton
      icon={hidden ? EyeOff : Eye}
      aria-label={hidden ? t("Show sensitive") : t("Hide sensitive")}
      onPress={() => {
        queryClient.setQueryData(["settings", "sensitive"], !hidden);
      }}
    />
  );
}
