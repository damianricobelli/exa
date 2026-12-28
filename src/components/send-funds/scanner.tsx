import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppState, Linking, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { CameraView, useCameraPermissions } from "expo-camera";
import { getStringAsync } from "expo-clipboard";
import { useFocusEffect, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { useQuery } from "@tanstack/react-query";

import { CameraOff } from "../../generated/icons/camera-off";
import { Flashlight } from "../../generated/icons/flashlight";
import { FlashlightOff } from "../../generated/icons/flashlight-off";
import { X } from "../../generated/icons/x";
import reportError from "../../utils/report-error";
import { toast } from "../../utils/toast";
import { cover } from "../../utils/update";
import useDesktop from "../../utils/use-desktop";
import useInsets from "../../utils/use-insets";
import zxing from "../../utils/zxing";
import Page from "../desktop/page";
import Footer from "../shared/footer";
import IconButton from "../shared/icon-button";
import Spinner from "../shared/spinner";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function Scanner({
  error,
  hint,
  onClose,
  onPaste,
  onScan,
  title,
}: {
  error?: string;
  hint: string;
  onClose: () => void;
  onPaste: (data: string) => void;
  onScan: (data: string) => boolean;
  title: string;
}) {
  const desktop = useDesktop();
  const focused = useIsFocused();
  const { top, bottom } = useInsets();
  const windowSize = useWindowDimensions();
  const [layout, setLayout] = useState<{ height: number; width: number }>();
  const { height, width } = layout ?? windowSize;

  const [active, setActive] = useState(true);
  const [torch, setTorch] = useState(false);
  const x = (width - hole) / 2;
  const y = desktop ? (height - hole) / 2 - 56 : Math.max(top + 60, (height - hole) / 2 - 40);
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
    // eslint-disable-next-line @eslint-react/set-state-in-effect -- scans again when the screen returns
    useCallback(() => {
      lastRef.current = undefined;
      handledRef.current = false;
      setActive(true);
      return () => {
        setActive(false);
      };
    }, []),
  );

  const denied = !!permission && !permission.granted && !ask;
  const view = (
    <View
      className="size-full bg-scanner"
      onLayout={({ nativeEvent }) => {
        setLayout({ height: nativeEvent.layout.height, width: nativeEvent.layout.width });
      }}
    >
      {focused && !desktop && <StatusBar style="light" />}
      {permission?.granted && active && (
        <CameraView
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={
            ready
              ? ({ data, cornerPoints }) => {
                  if (handledRef.current || lastRef.current === data) return;
                  if (Platform.OS !== "web" && cornerPoints.length > 0) {
                    // HACK expo-camera web reports wrong view coordinates
                    const cx = cornerPoints.reduce((sum, point) => sum + point.x, 0) / cornerPoints.length;
                    const cy = cornerPoints.reduce((sum, point) => sum + point.y, 0) / cornerPoints.length;
                    if (cx < x || cx > x + hole || cy < y || cy > y + hole) return;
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
      {permission?.granted && (
        <>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Path
              fill="#0b0d0c"
              fillOpacity={0.8}
              fillRule="evenodd"
              d={`M0 0H${width}V${height}H0Z M${x + radius} ${y}H${x + hole - radius}A${radius} ${radius} 0 0 1 ${x + hole} ${y + radius}V${y + hole - radius}A${radius} ${radius} 0 0 1 ${x + hole - radius} ${y + hole}H${x + radius}A${radius} ${radius} 0 0 1 ${x} ${y + hole - radius}V${y + radius}A${radius} ${radius} 0 0 1 ${x + radius} ${y}Z`}
            />
          </Svg>
          <View
            className="absolute items-center justify-center border-3 border-white"
            style={{
              top: y - 3,
              left: x - 3,
              width: hole + 6,
              height: hole + 6,
              borderRadius: radius + 3,
              pointerEvents: "none",
            }}
          >
            {!ready && !isError && <Spinner size="lg" className="text-white" />}
          </View>
        </>
      )}
      <View className="absolute inset-0 pointer-events-box-none" style={{ paddingTop: top, paddingBottom: bottom }}>
        {!desktop && (
          <View className="h-15 flex-row items-center gap-2 px-4">
            <IconButton icon={X} className={glass} aria-label={t("Close")} onBack={onClose} />
            <Text subHeadline emphasized role="heading" className="flex-1 text-center text-white" numberOfLines={1}>
              {title}
            </Text>
            {permission?.granted && Platform.OS !== "web" ? (
              <IconButton
                icon={torch ? FlashlightOff : Flashlight}
                className={torch ? "border-0 bg-white text-black" : glass}
                aria-label={torch ? t("Turn off flashlight") : t("Turn on flashlight")}
                onPress={() => {
                  setTorch(!torch);
                }}
              />
            ) : (
              <View className="size-11" />
            )}
          </View>
        )}
        <View className="flex-1 justify-center pointer-events-none">
          {denied && (
            <View className="items-center gap-4 px-8">
              <CameraOff size={40} className="text-white" />
              <Text headline emphasized role="heading" className="text-center text-white">
                {t("Exa can't use the camera")}
              </Text>
              <Text subHeadline className="text-center text-white">
                {desktop
                  ? t("Allow it in your browser to scan codes.")
                  : t("Allow it in your phone's settings to scan codes.")}
              </Text>
            </View>
          )}
        </View>
        {!denied && (
          <Text subHeadline role="status" aria-live="polite" className="min-h-13 px-8 text-center text-white">
            {isError ? t("The scanner didn't load.") : (error ?? hint)}
          </Text>
        )}
        <Footer>
          {denied && (
            <Button
              onPress={() => {
                if (Platform.OS === "web" || permission.canAskAgain) {
                  const uncover = cover();
                  requestPermission().catch(reportError).finally(uncover);
                } else Linking.openSettings().catch(reportError);
              }}
            >
              <Button.Label>{t("Allow camera")}</Button.Label>
            </Button>
          )}
          {isError && !denied && (
            <Button
              onPress={() => {
                refetch().catch(reportError);
              }}
            >
              <Button.Label>{t("Try again")}</Button.Label>
            </Button>
          )}
          <Button
            variant="secondary"
            className="bg-white/14 text-white active:bg-white/25"
            onPress={() => {
              getStringAsync()
                .then((data) => {
                  if (data.trim()) onPaste(data.trim());
                  else toast.warning(t("There's nothing copied to paste."));
                })
                .catch(reportError);
            }}
          >
            <Button.Label className="text-white">{t("Paste a detail")}</Button.Label>
          </Button>
        </Footer>
      </View>
    </View>
  );
  return desktop ? (
    <Page width="narrow" title={title} onBack={onClose}>
      <View className="mx-5 h-130 overflow-hidden rounded-panel">{view}</View>
    </Page>
  ) : (
    view
  );
}

const hole = 248;
const radius = 28;
const glass = "border-0 bg-white/14 text-white active:bg-white/25";
const styles = StyleSheet.create({ cameraView: { flex: 1 } });
