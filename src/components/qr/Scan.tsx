import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import RateSheet, { availabilityOptions, flag } from "./RateSheet";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import scannedReceiver from "../../utils/scannedReceiver";
import useTimeZone from "../../utils/useTimeZone";
import Scanner, { ScanError } from "../send-funds/Scanner";
import Text from "../shared/Text";

export default function Scan() {
  const router = useRouter();
  const { t } = useTranslation();
  const [invalid, setInvalid] = useState(false);
  const [rates, setRates] = useState(false);
  const timeZone = useTimeZone();
  const { data: pay } = useQuery(availabilityOptions(timeZone));
  const flags = pay?.currencies.map((currency) => flag(currency)).join("") ?? "";

  useEffect(() => {
    if (!invalid) return;
    const timer = setTimeout(() => setInvalid(false), 2000);
    return () => clearTimeout(timer);
  }, [invalid]);

  return (
    <View className="size-full relative bg-background">
      <Scanner
        paused={rates}
        onClose={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/(main)/(tabs)");
        }}
        onScan={(data) => {
          const scanned = scannedReceiver(data);
          if (scanned) {
            router.replace({ pathname: "/send-funds/receiver", params: scanned });
            return true;
          }
          if (data.trim()) {
            router.push({ pathname: "/qr/pay", params: { qr: data } });
            return true;
          }
          setInvalid(true);
          return false;
        }}
      >
        <View className="items-center gap-4">
          {invalid && <ScanError>{t("This QR code isn't supported yet. Try another one.")}</ScanError>}
          <Pressable
            role="button"
            className="flex-row items-center gap-1 py-4 px-6 rounded-full bg-subtle active:opacity-70"
            aria-label={t("Pay with QR at stores in {{flags}}", { flags })}
            onPress={() => {
              setRates(true);
            }}
          >
            <Text footnote emphasized className="text-white">
              {t("Pay with QR at stores in {{flags}}", { flags })}
            </Text>
            <ChevronRight size={20} className="text-white" />
          </Pressable>
        </View>
      </Scanner>
      <RateSheet
        open={rates}
        onClose={() => {
          setRates(false);
        }}
      />
    </View>
  );
}
