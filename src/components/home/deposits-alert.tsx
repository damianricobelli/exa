import React from "react";
import { useTranslation } from "react-i18next";

import { useIsFetching } from "@tanstack/react-query";

import { chains } from "@exactly/common/generated/chain";

import { RefreshCw } from "../../generated/icons/refresh-cw";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import InfoAlert from "../shared/info-alert";

import type { Query } from "@tanstack/react-query";

export default function DepositsAlert({ failed }: { failed: number[] }) {
  const { t } = useTranslation();
  const predicate = ({ queryKey }: Query) => queryKey[0] === "network" && failed.includes(Number(queryKey[1]));
  return (
    <InfoAlert
      icon={RefreshCw}
      title={t("Couldn't load your deposits on {{networks}}. Your balance may be incomplete.", {
        networks: failed.map((id) => chains.get(id)?.name).join(", "),
      })}
      actionText={t("Try again")}
      loading={useIsFetching({ predicate }) > 0}
      onPress={() => {
        queryClient.refetchQueries({ predicate }).catch(reportError);
      }}
    />
  );
}
