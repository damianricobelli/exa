import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useRouter } from "expo-router";

import AccountSheet from "./account-sheet";
import IconButton from "./icon-button";
import SensitiveButton from "./sensitive-button";
import Logo from "../../assets/images/logo.svg";
import { Settings } from "../../generated/icons/settings";
import useAccount from "../../utils/use-account";
import useColor from "../../utils/use-color";

export default function ProfileHeader() {
  const { t } = useTranslation();
  const { address } = useAccount();
  const router = useRouter();
  const background = useColor("background");
  const [open, setOpen] = useState(false);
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
        <SensitiveButton />
        <IconButton
          icon={Settings}
          aria-label={t("Settings")}
          onPress={() => {
            router.navigate("/settings");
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
