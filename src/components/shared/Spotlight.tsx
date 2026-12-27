import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Platform, Pressable, StatusBar, StyleSheet, useWindowDimensions, View } from "react-native";
import SVG, { Defs, Mask, Rect } from "react-native-svg";

export default function Spotlight({
  children,
  label,
  onDismiss,
  onPress,
  targetRef,
}: {
  children: React.ReactNode;
  label: string;
  onDismiss: () => void;
  onPress?: () => void;
  targetRef: React.RefObject<null | React.ComponentRef<typeof View>>;
}) {
  const { t } = useTranslation();
  const { width: screenWidth, height: windowHeight } = useWindowDimensions();
  const statusBarHeight = Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0;
  const screenHeight = windowHeight + statusBarHeight;
  const [target, setTarget] = useState<{ height: number; width: number; x: number; y: number }>();
  useEffect(() => {
    let attempts = 0;
    let previous: undefined | { height: number; width: number; x: number; y: number };
    const id = setInterval(() => {
      if (++attempts > 40) {
        clearInterval(id);
        return;
      }
      targetRef.current?.measureInWindow((x, y, width, height) => {
        const valid = width > 0 && height > 0 && y >= 0 && y + height <= screenHeight;
        if (valid && previous?.x === x && previous.y === y && previous.width === width && previous.height === height) {
          clearInterval(id);
          setTarget({ x, y, width, height });
          return;
        }
        previous = valid ? { x, y, width, height } : undefined;
      });
    }, 120);
    return () => clearInterval(id);
  }, [screenHeight, targetRef]);
  if (!target) return null;
  const cutout = {
    x: target.x - 8,
    y: target.y - 8 + statusBarHeight,
    width: target.width + 16,
    height: target.height + 16,
  };
  const cutoutRadius = cutout.height / 2;
  const tooltipTop = cutout.y + cutout.height + 12;
  const tooltipLeft = Math.max(16, Math.min(cutout.x + cutout.width / 2 - 100, screenWidth - 216));
  const arrowLeft = cutout.x + cutout.width / 2 - tooltipLeft - 6;
  const backdrop = (
    <SVG width={screenWidth} height={screenHeight}>
      <Defs>
        <Mask id="cutout">
          <Rect width={screenWidth} height={screenHeight} fill="white" />
          <Rect
            transform={[{ translateX: cutout.x }, { translateY: cutout.y }]}
            width={cutout.width}
            height={cutout.height}
            rx={cutoutRadius}
            fill="black"
          />
        </Mask>
      </Defs>
      <Rect width={screenWidth} height={screenHeight} fill="rgba(0,0,0,0.56)" mask="url(#cutout)" />
      <Rect
        transform={[{ translateX: cutout.x }, { translateY: cutout.y }]}
        width={cutout.width}
        height={cutout.height}
        rx={cutoutRadius}
        fill="none"
        stroke="white"
        strokeWidth={2}
      />
    </SVG>
  );
  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onDismiss}>
      <Pressable style={StyleSheet.absoluteFill} aria-label={t("Dismiss")} onPress={onDismiss}>
        {backdrop}
      </Pressable>
      <Pressable
        aria-label={label}
        style={[
          styles.cutoutPress,
          { top: cutout.y, left: cutout.x, width: cutout.width, height: cutout.height, borderRadius: cutoutRadius },
        ]}
        onPress={() => {
          onPress?.();
          onDismiss();
        }}
      />
      <Pressable
        className="absolute w-50 bg-overlay rounded-xl p-4"
        style={{ top: tooltipTop, left: tooltipLeft }}
        onPress={() => {
          onPress?.();
          onDismiss();
        }}
      >
        <View className="absolute -top-1.5 w-3 h-3 bg-overlay rounded-xs rotate-45" style={{ left: arrowLeft }} />
        {children}
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({ cutoutPress: { position: "absolute" } });
