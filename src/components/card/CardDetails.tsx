import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useQuery } from "@tanstack/react-query";
import { useUniwind } from "uniwind";

import { BASE_PRODUCT_ID, CLASSIC_PRODUCT_ID, PLATINUM_PRODUCT_ID, SIGNATURE_PRODUCT_ID } from "@exactly/common/panda";

import DismissableAlert from "./DismissableAlert";
import ExaLogoDark from "../../assets/images/exa-logo-dark.svg";
import ExaLogoLight from "../../assets/images/exa-logo-light.svg";
import ExaLogoSignature from "../../assets/images/exa-logo-signature.svg";
import VisaLogoCorporate from "../../assets/images/visa-logo-corporate.svg";
import VisaLogoDark from "../../assets/images/visa-logo-dark.svg";
import VisaLogoLight from "../../assets/images/visa-logo-light.svg";
import VisaLogoSignature from "../../assets/images/visa-logo-signature.svg";
import { Copy } from "../../generated/icons/Copy";
import { copy } from "../../utils/clipboard";
import cn from "../../utils/cn";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { isOffboarded } from "../../utils/server";
import { toast } from "../../utils/toast";
import useConceal from "../../utils/useConceal";
import IconButton from "../shared/IconButton";
import ModalSheet, { ScrollView } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";

import type { CardDetails as CardDetailsData, CardSecrets } from "../../utils/server";

export default function CardDetails({
  open,
  onClose,
  onOffboarded,
}: {
  onClose: () => void;
  onOffboarded: () => void;
  open: boolean;
}) {
  const { theme } = useUniwind();
  const { t } = useTranslation();
  const { data: alertShown } = useQuery({ queryKey: ["settings", "alertShown"] });
  const { data: details } = useQuery<CardDetailsData>({ queryKey: ["card", "details"] });
  const { data, isPending, error } = useQuery<CardSecrets>({
    queryKey: ["card", "secrets", details?.cardId],
    enabled: open,
    staleTime: (query) => (query.state.data ? Infinity : 0),
  });
  const offboarded = open && isOffboarded(error);
  useEffect(() => {
    if (offboarded) onOffboarded();
  }, [offboarded, onOffboarded]);
  useConceal(open, onClose);
  const card = isPending ? { ...placeholder, ...details } : data;
  const corporate = card?.productId === CLASSIC_PRODUCT_ID;
  const banner = corporate || card?.productId === SIGNATURE_PRODUCT_ID || card?.productId === BASE_PRODUCT_ID;
  return (
    <ModalSheet open={open} onClose={onClose}>
      <SafeView className="pt-0 size-full">
        <ScrollView>
          <View className="size-full flex-1 items-center w-full">
            <View className="gap-6 flex-1 px-5 py-4 pb-0 w-full">
              {isPending ? (
                <Skeleton width="100%" height={220} radius={20} />
              ) : card ? (
                <View
                  aria-hidden={isPending}
                  className={cn(
                    "rounded-xl border border-border px-6 pt-16 pb-16 justify-between w-full gap-4",
                    card.productId === BASE_PRODUCT_ID
                      ? "bg-base"
                      : corporate
                        ? "bg-card-business"
                        : card.productId === SIGNATURE_PRODUCT_ID
                          ? "bg-card"
                          : "bg-foreground",
                  )}
                >
                  {banner ? (
                    <>
                      <View className="absolute top-4 left-6">
                        <ExaLogoSignature height={20} width={63} />
                      </View>
                      <View className="absolute top-4 right-6">
                        {corporate ? (
                          <VisaLogoCorporate height={38} width={72} />
                        ) : (
                          <VisaLogoSignature height={40} width={72} />
                        )}
                      </View>
                    </>
                  ) : (
                    <>
                      <View className="absolute top-4 left-6">
                        {theme === "dark" ? (
                          <ExaLogoDark height={20} width={63} />
                        ) : (
                          <ExaLogoLight height={20} width={63} />
                        )}
                      </View>
                      <View className="absolute bottom-4 right-6">
                        {theme === "dark" ? (
                          <VisaLogoDark height={40} width={72} />
                        ) : (
                          <VisaLogoLight height={40} width={72} />
                        )}
                      </View>
                    </>
                  )}
                  <View className="flex-row gap-4 items-center flex-wrap">
                    <Text
                      headline
                      className={cn(
                        "tracking-[2px] font-mono",
                        card.productId === PLATINUM_PRODUCT_ID ? "text-background" : "text-white",
                      )}
                    >
                      {card.pan?.match(/.{1,4}/g)?.join(" ") ?? ""}
                    </Text>
                    <IconButton
                      icon={Copy}
                      aria-label={t("Copy card number")}
                      disabled={isPending}
                      size={16}
                      className={card.productId === PLATINUM_PRODUCT_ID ? "text-background" : "text-white"}
                      onPress={() => {
                        copy(card.pan ?? "")
                          .then(() => {
                            toast.success(t("Card number copied!"), { duration: 1000 });
                          })
                          .catch(reportError);
                      }}
                    />
                  </View>
                  <View className="flex-row gap-6 items-center flex-wrap">
                    <View className="flex-row items-center gap-2">
                      <Text caption className="text-white">
                        {t("Expires")}
                      </Text>
                      <Text
                        headline
                        className={cn(
                          "tracking-[2px] font-mono",
                          card.productId === PLATINUM_PRODUCT_ID ? "text-background" : "text-white",
                        )}
                      >
                        {`${card.expirationMonth}/${card.expirationYear.length === 4 ? card.expirationYear.slice(-2) : card.expirationYear}`}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <Text caption className="text-white">
                        {t("CVV")}
                      </Text>
                      <Text
                        headline
                        className={cn(
                          "tracking-[2px] font-mono",
                          card.productId === PLATINUM_PRODUCT_ID ? "text-background" : "text-white",
                        )}
                      >
                        {card.cvc}
                      </Text>
                    </View>
                  </View>
                  <View>
                    <Text
                      emphasized
                      headline
                      className={cn(
                        "tracking-[2px]",
                        card.productId === PLATINUM_PRODUCT_ID ? "text-background" : "text-white",
                      )}
                    >
                      {card.displayName}
                    </Text>
                  </View>
                </View>
              ) : null}
              {card && alertShown ? (
                <DismissableAlert
                  text={t("Manually add your card to Apple Pay & Google Pay to make contactless payments.")}
                  onDismiss={() => {
                    queryClient.setQueryData(["settings", "alertShown"], false);
                  }}
                />
              ) : null}
              <View className="flex-row self-center">
                <Pressable onPress={onClose} hitSlop={20}>
                  <Text emphasized footnote className="text-link">
                    {t("Close")}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeView>
    </ModalSheet>
  );
}

const placeholder = {
  productId: "",
  displayName: "-",
  expirationMonth: "00",
  expirationYear: "00",
  pan: "0000000000000000",
  cvc: "000",
};
