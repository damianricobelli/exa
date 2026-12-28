import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import chain from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shorten-hex";

import Term from "./term";
import formatMoment from "../../utils/format-moment";
import { lifiChainsOptions } from "../../utils/lifi";
import openBrowser from "../../utils/open-browser";
import reportError from "../../utils/report-error";

export default function TransactionDetails({
  chainId = chain.id,
  children,
  destination,
  fee,
  hash,
}: {
  chainId?: number;
  children?: React.ReactNode;
  destination?: string;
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
  const network = chainId === chain.id ? chain.name : (found?.name ?? String(chainId));
  const explorer =
    chainId === chain.id ? chain.blockExplorers?.default.url : found?.metamask.blockExplorerUrls[0]?.replace(/\/$/, "");
  return (
    <View>
      {children}
      <Term label={t("Network fee")} value={fee ?? t("Free")} />
      <Term
        label={t("Network")}
        value={destination ? t("{{from}} to {{to}}", { from: network, to: destination }) : network}
      />
      <Term label={t("Date")} value={formatMoment(now, language)} />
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
