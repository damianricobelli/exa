import useColor from "../../utils/useColor";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { setStringAsync } from "expo-clipboard";
import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import CopyAddressSheet from "./CopyAddressSheet";
import IconButton from "./IconButton";
import StatusIndicator from "./StatusIndicator";
import Logo from "../../assets/images/logo.svg";
import { ClockArrowUp } from "../../generated/icons/ClockArrowUp";
import { Eye } from "../../generated/icons/Eye";
import { EyeOff } from "../../generated/icons/EyeOff";
import { Settings } from "../../generated/icons/Settings";
import openShare from "../../utils/openShare";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import usePendingOperations from "../../utils/usePendingOperations";

export default function ProfileHeader() {
  const { t } = useTranslation();
  const { address } = useAccount();
  const [copyAddressShown, setCopyAddressShown] = useState(false);
  const router = useRouter();
  const background = useColor("background");
  const {
    count,
    pending,
    settled,
    proposals: { isFetching: pendingProposalsFetching },
  } = usePendingOperations();
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  function toggle() {
    queryClient.setQueryData(["settings", "sensitive"], !hidden);
  }
  return (
    <View className="flex-row items-center justify-between gap-4 px-4 py-2">
      <Pressable
        role="button"
        hitSlop={4}
        aria-label={t("Your account")}
        disabled={!address}
        className="size-11 items-center justify-center rounded-full bg-foreground active:opacity-70"
        onPress={() => {
          if (!address) return;
          setStringAsync(address)
            .then(() => {
              setCopyAddressShown(true);
            })
            .catch(async (error: unknown) => {
              reportError(error);
              await openShare({ message: address });
            })
            .catch(reportError);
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
        {pending + settled > 0 && (
          <View>
            <IconButton
              icon={ClockArrowUp}
              aria-label={t("Pending operations")}
              disabled={pendingProposalsFetching && pending + settled === count}
              onPress={() => {
                router.push("/pending-proposals");
              }}
            />
            {pending > 0 && <StatusIndicator type="notification" />}
          </View>
        )}
        <IconButton
          icon={Settings}
          aria-label={t("Settings")}
          onPress={() => {
            router.push("/settings");
          }}
        />
      </View>
      <CopyAddressSheet
        open={copyAddressShown}
        onClose={() => {
          setCopyAddressShown(false);
        }}
      />
    </View>
  );
}
