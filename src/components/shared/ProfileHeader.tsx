import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import AccountSheet from "./AccountSheet";
import IconButton from "./IconButton";
import Logo from "../../assets/images/logo.svg";
import { Eye } from "../../generated/icons/Eye";
import { EyeOff } from "../../generated/icons/EyeOff";
import { Settings } from "../../generated/icons/Settings";
import queryClient from "../../utils/queryClient";
import useAccount from "../../utils/useAccount";
import useColor from "../../utils/useColor";

export default function ProfileHeader() {
  const { t } = useTranslation();
  const { address } = useAccount();
  const router = useRouter();
  const background = useColor("background");
  const [open, setOpen] = useState(false);
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  function toggle() {
    queryClient.setQueryData(["settings", "sensitive"], !hidden);
  }
  return (
    <View className="flex-row items-center h-15 justify-between gap-4 px-5">
      <Pressable
        role="button"
        hitSlop={4}
        aria-label={t("Your account")}
        disabled={!address}
        className="size-11 items-center justify-center rounded-full bg-foreground active:opacity-70"
        onPress={() => {
          setOpen(true);
        }}
      >
        <Logo width={18} height={18} color={background} />
      </Pressable>
      <View className="flex-row items-center gap-2">
        <IconButton
          icon={hidden ? EyeOff : Eye}
          aria-label={hidden ? t("Show sensitive") : t("Hide sensitive")}
          onPress={toggle}
        />
        <IconButton
          icon={Settings}
          aria-label={t("Settings")}
          onPress={() => {
            router.push("/settings");
          }}
        />
      </View>
      <AccountSheet
        open={open}
        onClose={() => {
          setOpen(false);
        }}
      />
    </View>
  );
}
