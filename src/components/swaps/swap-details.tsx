import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import estimate from "../../utils/estimate";
import usd from "../../utils/usd";
import Term from "../shared/term";

export default function SwapDetails({
  duration,
  exchange,
  fee,
  minimum,
  networkFeeUSD,
  ownerPays,
  pay,
  receive,
  slippage,
}: {
  duration?: null | number;
  exchange: string;
  fee?: number;
  minimum: string;
  networkFeeUSD?: number;
  ownerPays?: boolean;
  pay: string;
  receive: string;
  slippage: bigint;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <View>
      <Term label={t("You pay")} value={pay} />
      <Term label={t("You receive")} value={receive} />
      <Term label={t("Minimum you receive")} value={minimum} />
      {fee !== undefined && (
        <Term
          label={t("Swap fee")}
          value={fee.toLocaleString(language, { style: "percent", maximumFractionDigits: 3 })}
        />
      )}
      <Term
        label={t("Network fee")}
        loading={!ownerPays && networkFeeUSD === undefined}
        value={ownerPays ? t("Paid by your wallet") : networkFeeUSD ? usd(networkFeeUSD, language) : t("Free")}
      />
      {duration !== undefined && (
        <Term
          label={t("Arrives")}
          loading={duration === null}
          value={duration === null ? "" : t("In about {{count}} minutes", { count: estimate(duration).minutes })}
        />
      )}
      <Term
        label={t("Max price change")}
        value={(Number(slippage) / 1000).toLocaleString(language, { style: "percent", maximumFractionDigits: 2 })}
      />
      <Term label={t("Swap via")} value={exchange} />
    </View>
  );
}
