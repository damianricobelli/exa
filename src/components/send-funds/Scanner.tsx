import { useWindowDimensions } from "react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppState, Linking, Platform, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { CameraView, useCameraPermissions } from "expo-camera";
import { useFocusEffect } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Flashlight } from "../../generated/icons/Flashlight";
import { FlashlightOff } from "../../generated/icons/FlashlightOff";
import { X } from "../../generated/icons/X";
import reportError from "../../utils/reportError";
import { cover } from "../../utils/update";
import useInsets from "../../utils/useInsets";
import zxing from "../../utils/zxing";
import IconButton from "../shared/IconButton";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Scanner({
  children,
  onClose,
  onScan,
  paused = false,
}: {
  children?: React.ReactNode;
  onClose: () => void;
  onScan: (data: string) => boolean;
  paused?: boolean;
}) {
  const { top, bottom } = useInsets();
  const windowSize = useWindowDimensions();
  const [layout, setLayout] = useState<{ height: number; width: number }>();
  const { height, width } = layout ?? windowSize;

  const [active, setActive] = useState(true);
  const [torch, setTorch] = useState(false);
  const hole = Math.min(width, height) * (288 / 390);
  const corners = hole * (340 / 288);
  const y = Math.min(top + 8 + 40 + 64 + (corners - hole) / 2, (height - hole) / 2);
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const {
    isSuccess: ready,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["zxing"],
    queryFn: zxing,
    initialData: Platform.OS === "web" ? undefined : null,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const { t } = useTranslation();
  const lastRef = useRef<string>(undefined);
  const handledRef = useRef(false);
  const [asked, setAsked] = useState(false);
  const ask = !!permission && !permission.granted && permission.canAskAgain && !asked;

  useEffect(() => {
    if (!ask) return;
    const uncover = cover();
    requestPermission()
      .catch(reportError)
      .finally(() => {
        uncover();
        setAsked(true);
      });
  }, [ask, requestPermission]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") getPermission().catch(reportError);
    });
    return () => subscription.remove();
  }, [getPermission]);

  useFocusEffect(
    useCallback(() => {
      lastRef.current = undefined;
      handledRef.current = false;
      setActive(true);
      return () => {
        setActive(false);
      };
    }, []),
  );

  if (!permission || ask) {
    return (
      <View className="size-full bg-card">
        <Back onClose={onClose} />
      </View>
    );
  }
  if (!permission.granted) {
    return (
      <Denied
        onClose={onClose}
        onSettings={() => {
          if (Platform.OS === "web" || permission.canAskAgain) {
            const uncover = cover();
            requestPermission().catch(reportError).finally(uncover);
          } else Linking.openSettings().catch(reportError);
        }}
      />
    );
  }
  return (
    <View
      className="size-full bg-background"
      onLayout={({ nativeEvent }) => {
        setLayout({ height: nativeEvent.layout.height, width: nativeEvent.layout.width });
      }}
    >
      {active && (
        <CameraView
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={
            ready && !paused
              ? ({ data, cornerPoints }) => {
                  if (handledRef.current || lastRef.current === data) return;
                  if (Platform.OS !== "web" && cornerPoints.length > 0) {
                    // HACK expo-camera web reports wrong view coordinates
                    const cx = cornerPoints.reduce((sum, point) => sum + point.x, 0) / cornerPoints.length;
                    const cy = cornerPoints.reduce((sum, point) => sum + point.y, 0) / cornerPoints.length;
                    if (cx < (width - hole) / 2 || cx > (width + hole) / 2 || cy < y || cy > y + hole) return;
                  }
                  lastRef.current = data;
                  if (!onScan(data)) return;
                  handledRef.current = true;
                  setActive(false);
                }
              : undefined
          }
          facing="back"
          enableTorch={torch}
          style={styles.cameraView}
        />
      )}
      {isError ? (
        <View className="absolute size-full justify-center items-center">
          <View className="gap-4 p-4">
            <Text subHeadline className="text-white text-center">
              {t("An error occurred. Please try again later.")}
            </Text>
            <Button
              variant="secondary"
              className="self-center"
              onPress={() => {
                refetch().catch(reportError);
              }}
            >
              <Button.Label>{t("Try again")}</Button.Label>
            </Button>
          </View>
        </View>
      ) : (
        <Frame corners={corners} height={height} hole={hole} width={width} x={(width - hole) / 2} y={y} />
      )}
      <View className="absolute items-center inset-x-0" style={{ bottom: bottom + 40 }}>
        {children}
      </View>
      {!isError && Platform.OS !== "web" && (
        <View className="absolute items-center inset-x-0" style={{ top: y + (hole + corners) / 2 + 24 }}>
          <View className="w-10 h-10 rounded-full justify-center items-center bg-subtle">
            <IconButton
              icon={torch ? FlashlightOff : Flashlight}
              className="text-white"
              aria-label={torch ? t("Turn off flashlight") : t("Turn on flashlight")}
              onPress={() => {
                setTorch(!torch);
              }}
            />
          </View>
        </View>
      )}
      <Back onClose={onClose} />
    </View>
  );
}

function Back({ onClose }: { onClose: () => void }) {
  const { top } = useInsets();
  const { t } = useTranslation();
  return (
    <View className="absolute rounded-full left-4 p-2" style={{ top }}>
      <IconButton icon={ArrowLeft} className="text-white" aria-label={t("Back")} onBack={onClose} />
    </View>
  );
}

export function ScanError({ children }: { children: string }) {
  return (
    <View role="alert" className="flex-row self-stretch items-center gap-2 mx-6 py-5 pl-2 pr-12 rounded-full bg-white">
      <X size={32} className="text-danger" strokeWidth={2.2} />
      <Text caption className="flex-1 text-card">
        {children}
      </Text>
    </View>
  );
}

function Denied({ onClose, onSettings }: { onClose: () => void; onSettings: () => void }) {
  const { bottom } = useInsets();
  const { t } = useTranslation();
  return (
    <View className="size-full bg-card px-4" style={{ paddingBottom: bottom + 40 }}>
      <View className="flex-1 justify-center px-6">
        <Text title emphasized className="text-center text-white">
          {t("Turn on camera access in Settings to scan QR codes")}
        </Text>
      </View>
      <View className="gap-6">
        <Button onPress={onSettings}>
          <Button.Label>{t("Open settings")}</Button.Label>
        </Button>
        <Text emphasized footnote className="text-center text-link" role="button" onPress={onClose}>
          {t("Not now")}
        </Text>
      </View>
    </View>
  );
}

function Frame({
  corners,
  height,
  hole,
  width,
  x,
  y,
}: {
  corners: number;
  height: number;
  hole: number;
  width: number;
  x: number;
  y: number;
}) {
  const radius = 16;
  return (
    <>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path
          fill={"#1a211e"}
          fillOpacity={0.8}
          fillRule="evenodd"
          d={`M0 0H${width}V${height}H0Z M${x + radius} ${y}H${x + hole - radius}A${radius} ${radius} 0 0 1 ${x + hole} ${y + radius}V${y + hole - radius}A${radius} ${radius} 0 0 1 ${x + hole - radius} ${y + hole}H${x + radius}A${radius} ${radius} 0 0 1 ${x} ${y + hole - radius}V${y + radius}A${radius} ${radius} 0 0 1 ${x + radius} ${y}Z`}
        />
      </Svg>
      <View
        className="absolute"
        style={{ top: y - (corners - hole) / 2, left: (width - corners) / 2 }}
        pointerEvents="none"
      >
        <Svg width={corners} height={corners} viewBox="0 0 340 340">
          {cornerPaths.map((d) => (
            <Path key={d} d={d} fill={"#d7dad9"} />
          ))}
        </Svg>
      </View>
    </>
  );
}

const cornerPaths = [
  "M10 310C10 321.046 18.9543 330 30 330H57C59.7614 330 62 332.239 62 335C62 337.761 59.7614 340 57 340H30C13.4315 340 0 326.569 0 310V283C0 280.239 2.23858 278 5 278C7.76142 278 10 280.239 10 283V310Z",
  "M340 310C340 326.569 326.569 340 310 340H283C280.239 340 278 337.761 278 335C278 332.239 280.239 330 283 330H310C321.046 330 330 321.046 330 310V283C330 280.239 332.239 278 335 278C337.761 278 340 280.239 340 283V310Z",
  "M62 5C62 7.76142 59.7614 10 57 10H30C18.9543 10 10 18.9543 10 30V57C10 59.7614 7.76142 62 5 62C2.23858 62 0 59.7614 0 57V30C0 13.4315 13.4315 0 30 0H57C59.7614 0 62 2.23858 62 5Z",
  "M310 0C326.569 0 340 13.4315 340 30V57C340 59.7614 337.761 62 335 62C332.239 62 330 59.7614 330 57V30C330 18.9543 321.046 10 310 10H283C280.239 10 278 7.76142 278 5C278 2.23858 280.239 0 283 0H310Z",
];

const styles = StyleSheet.create({ cameraView: { flex: 1 } });
