import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import chain from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shortenHex";

import Term from "./Term";
import formatDate from "../../utils/formatDate";
import { lifiChainsOptions } from "../../utils/lifi";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";

export default function TransactionDetails({
  chainId = chain.id,
  children,
  fee,
  hash,
}: {
  chainId?: number;
  children?: React.ReactNode;
  fee?: string;
  hash?: string;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [now] = useState(Date.now);
  const { data: chains } = useQuery(lifiChainsOptions);
  const found = chains?.find((item) => item.id === chainId);
  const explorer =
    chainId === chain.id ? chain.blockExplorers?.default.url : found?.metamask.blockExplorerUrls[0]?.replace(/\/$/, "");
  return (
    <View>
      {children}
      <Term label={t("Network fee")} value={fee ?? t("Free")} />
      <Term label={t("Network")} value={chainId === chain.id ? chain.name : (found?.name ?? String(chainId))} />
      <Term
        label={t("Date")}
        value={formatDate(now, language, { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}
      />
      {hash && (
        <Term
          label={t("Receipt")}
          value={shortenHex(hash)}
          onPress={
            explorer
              ? () => {
                  openBrowser(`${explorer}/tx/${hash}`).catch(reportError);
                }
              : undefined
          }
        />
      )}
    </View>
  );
}
