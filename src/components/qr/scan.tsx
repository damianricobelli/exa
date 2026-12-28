import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { availabilityOptions } from "./rate-sheet";
import scannedReceiver from "../../utils/scanned-receiver";
import useBack from "../../utils/use-back";
import useDesktop from "../../utils/use-desktop";
import useTimeZone from "../../utils/use-time-zone";
import Scanner from "../send-funds/scanner";

export default function Scan() {
  const router = useRouter();
  const back = useBack();
  const { t } = useTranslation();
  const desktop = useDesktop();
  const [invalid, setInvalid] = useState(false);
  const { data: pay } = useQuery(availabilityOptions(useTimeZone()));

  useEffect(() => {
    if (!invalid) return;
    const timer = setTimeout(() => setInvalid(false), 4000);
    return () => clearTimeout(timer);
  }, [invalid]);

  return (
    <Scanner
      title={pay?.available ? t("Pay with QR") : t("Scan QR code")}
      hint={
        pay?.available
          ? desktop
            ? t("Show the camera a store, PIX or address QR code.")
            : t("Point at a store, PIX or address QR code.")
          : desktop
            ? t("Show the camera the QR code of an address.")
            : t("Point at the QR code of an address.")
      }
      error={invalid ? t("This QR code isn't supported yet. Try another one.") : undefined}
      onClose={() => {
        back(() => {
          router.replace("/(main)/(tabs)");
        });
      }}
      onPaste={(receiver) => {
        router.dismissTo({ pathname: "/send-funds", params: { receiver } });
      }}
      onScan={(data) => {
        const scanned = scannedReceiver(data);
        if (scanned) {
          router.dismissTo({ pathname: "/send-funds", params: scanned });
          return true;
        }
        if (data.trim()) {
          router.navigate({ pathname: "/qr/pay", params: { qr: data } });
          return true;
        }
        setInvalid(true);
        return false;
      }}
    />
  );
}
