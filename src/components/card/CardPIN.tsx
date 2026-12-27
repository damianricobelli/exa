import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import reportError from "../../utils/reportError";
import { isOffboarded } from "../../utils/server";
import useConceal from "../../utils/useConceal";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

import type { CardWithPIN } from "../../utils/server";

export default function CardPIN({
  open,
  onClose,
  onOffboarded,
}: {
  onClose: () => void;
  onOffboarded: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  const { data: card, isPending, error, refetch } = useQuery<CardWithPIN>({ queryKey: ["card", "pin"], enabled: open });
  const offboarded = open && isOffboarded(error);
  useEffect(() => {
    if (offboarded) onOffboarded();
  }, [offboarded, onOffboarded]);
  useConceal(open, onClose);
  return (
    <ModalSheet open={open} onClose={onClose} scrollsUnderInset>
      <SafeView className="pt-0 size-full">
        <ScrollView className="web:max-h-screen">
          <View className="size-full flex-1">
            <View className="flex-1 px-5 py-4 pb-0">
              <View className="gap-5">
                <View className="gap-4">
                  <Text emphasized headline>
                    {t("View Exa Card PIN number")}
                  </Text>
                  <Text className="text-muted" subHeadline>
                    {t("Your card’s PIN may be required to confirm transactions and ensure security.")}
                  </Text>
                </View>
                {isPending ? (
                  <Skeleton width="100%" height={64} radius={16} />
                ) : (
                  <Countdown
                    pin={card?.details.pin}
                    error={error}
                    onRetry={() => {
                      refetch().catch(reportError);
                    }}
                  />
                )}
                <View className="flex-row self-center">
                  <Pressable onPress={onClose} hitSlop={20}>
                    <Text emphasized footnote className="text-link">
                      {t("Close")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
          <Inset />
        </ScrollView>
      </SafeView>
    </ModalSheet>
  );
}

function Countdown({ pin, error, onRetry }: { error: unknown; onRetry: () => void; pin?: string }) {
  const { t } = useTranslation();
  const [displayPIN, setDisplayPIN] = useState(true);
  const [countdown, setCountdown] = useState(5);
  const timerRef = useRef<ReturnType<typeof setInterval>>(undefined);

  function startTimer() {
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCountdown((previous) => {
        if (previous <= 1) {
          clearInterval(timerRef.current);
          setDisplayPIN(false);
          return 0;
        }
        return previous - 1;
      });
    }, 1000);
  }

  useEffect(() => {
    if (pin) startTimer();
    return () => {
      clearInterval(timerRef.current);
    };
  }, [pin]);

  function handleToggle() {
    if (displayPIN) {
      clearInterval(timerRef.current);
      setDisplayPIN(false);
      setCountdown(0);
    } else {
      setDisplayPIN(true);
      setCountdown(5);
      startTimer();
    }
  }

  const label = error ? t("Retry") : pin && displayPIN ? t("Hide PIN") : t("Show PIN");
  return (
    <View className="gap-4">
      {!error && pin ? (
        <View className="flex-row flex-wrap justify-center gap-6">
          {Array.from({ length: pin.length }).map((_, index) => (
            // eslint-disable-next-line @eslint-react/no-array-index-key
            <Text className="text-[48px] font-mono" maxFontSizeMultiplier={1} key={index}>
              {displayPIN ? pin[index] : "*"}
            </Text>
          ))}
        </View>
      ) : (
        <Text className="text-[48px] font-mono" maxFontSizeMultiplier={1}>
          {t("N/A")}
        </Text>
      )}
      <Button
        disabled={!error && !pin}
        aria-label={label}
        onPress={() => {
          if (error) {
            onRetry();
            return;
          }
          handleToggle();
        }}
      >
        <Button.Label>{label}</Button.Label>
        {!error && !!pin && displayPIN && countdown > 0 && (
          <Button.Label className="flex-none">{countdown}</Button.Label>
        )}
      </Button>
    </View>
  );
}
