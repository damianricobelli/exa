import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { FadeIn, FadeOut } from "react-native-reanimated";

import { useQuery } from "@tanstack/react-query";

import { Copy } from "../../generated/icons/Copy";
import { copy } from "../../utils/clipboard";
import reportError from "../../utils/reportError";
import { isOffboarded } from "../../utils/server";
import { toast } from "../../utils/toast";
import useConceal from "../../utils/useConceal";
import AnimatedView from "../shared/AnimatedView";
import IconButton from "../shared/IconButton";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";

import type { CardDetails as CardDetailsData, CardSecrets } from "../../utils/server";

export default function CardDetails({ onClose, onOffboarded }: { onClose: () => void; onOffboarded: () => void }) {
  const { t } = useTranslation();
  const { data: details } = useQuery<CardDetailsData>({ queryKey: ["card", "details"] });
  const { data: card, error } = useQuery<CardSecrets>({
    queryKey: ["card", "secrets", details?.cardId],
    staleTime: (query) => (query.state.data ? Infinity : 0),
  });
  const offboarded = isOffboarded(error);
  useEffect(() => {
    if (offboarded) onOffboarded();
  }, [offboarded, onOffboarded]);
  useConceal(true, onClose);
  const pan = card?.pan;
  return (
    <AnimatedView
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(150)}
      className="absolute inset-0 justify-between overflow-hidden rounded-[20px] bg-card p-6"
    >
      <View className="h-11 flex-row items-center justify-between gap-2">
        {pan ? (
          <>
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              maxFontSizeMultiplier={1.1}
              className="shrink font-mono text-[21px] tracking-[0.02em] text-white"
            >
              {pan.match(/.{1,4}/g)?.join(" ")}
            </Text>
            <IconButton
              icon={Copy}
              size={20}
              aria-label={t("Copy card number")}
              className="text-white"
              onPress={() => {
                copy(pan)
                  .then(() => {
                    toast.success(t("Card number copied!"), { duration: 1000 });
                  })
                  .catch(reportError);
              }}
            />
          </>
        ) : (
          <Skeleton width={230} height={20} />
        )}
      </View>
      <View className="flex-row gap-8">
        <Field
          label={t("Expires")}
          value={card && `${card.expirationMonth}/${card.expirationYear.slice(-2)}`}
          width={48}
        />
        <Field label={t("Code")} value={card?.cvc} width={32} />
        <Field fill label={t("Name on card")} value={card?.displayName} width={96} />
      </View>
    </AnimatedView>
  );
}

function Field({ fill, label, value, width }: { fill?: boolean; label: string; value?: null | string; width: number }) {
  return (
    <View className={fill ? "shrink" : undefined}>
      <Text footnote maxFontSizeMultiplier={1.1} className="text-white/70">
        {label}
      </Text>
      {value ? (
        <Text numberOfLines={1} maxFontSizeMultiplier={1.1} className="tabular-nums text-white">
          {value}
        </Text>
      ) : (
        <View className="h-6 justify-center">
          <Skeleton width={width} height={16} />
        </View>
      )}
    </View>
  );
}
