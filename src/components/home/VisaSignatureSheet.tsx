import React, { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";
import { SvgUri } from "react-native-svg";

import { useRouter } from "expo-router";

import { toast } from "../../utils/toast";
import { useMutation } from "@tanstack/react-query";

import SignatureCard from "../../assets/images/signature-full.svg";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Check } from "../../generated/icons/Check";
import { X } from "../../generated/icons/X";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { setCardStatus } from "../../utils/server";
import IconButton from "../shared/IconButton";
import ModalSheet, { ScrollView } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Spinner from "../shared/Spinner";

const scrollContentContainerStyle = { flexGrow: 1, paddingTop: 50 };

export default function VisaSignatureSheet({ open, onClose }: { onClose: () => void; open: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();

  const [acknowledged, setAcknowledged] = useState(true);

  const {
    mutateAsync: upgradeCard,
    isIdle,
    isError,
    isPending,
    isSuccess,
    reset,
  } = useMutation({
    mutationFn: setCardStatus,
    onSuccess: async () => {
      await queryClient.resetQueries({ queryKey: ["card", "details"] });
      toast.success(t("Card upgraded successfully"), { duration: 1000 });
    },
    meta: { toast: () => [t("Error upgrading card"), { duration: 1000 }] },
  });

  const onSuccess = useCallback(() => {
    reset();
    onClose();
    router.push("/card");
  }, [reset, onClose, router]);

  const close = useCallback(() => {
    if (isSuccess) {
      onSuccess();
      return;
    }
    onClose();
  }, [isSuccess, onSuccess, onClose]);
  return (
    <ModalSheet key={open ? "open" : "closed"} open={open} onClose={close} heightPercent={100} surface="black">
      <SafeView className="pt-0 flex-1 bg-black">
        <View className="absolute top-6 right-6 z-[100000]">
          <IconButton icon={X} size={25} className="text-muted" aria-label={t("Close")} onPress={close} />
        </View>
        <ScrollView contentContainerStyle={scrollContentContainerStyle} className="web:max-h-screen">
          <View
            className={cn(
              "flex-1 px-6 pt-6 gap-6",
              isSuccess || isIdle || isError ? "justify-between" : "justify-center",
            )}
          >
            <View className="flex-1 justify-center items-center">
              {isPending ? (
                <SvgUri
                  width="100%"
                  height="100%"
                  preserveAspectRatio="xMidYMid"
                  uri="https://assets.exactly.app/platinum-full.svg"
                />
              ) : (
                <SignatureCard
                  width="100%"
                  height="100%"
                  preserveAspectRatio="xMidYMid"
                  {...(Platform.OS === "web" ? undefined : { shouldRasterizeIOS: true })}
                />
              )}
            </View>
            {(isIdle || isError) && (
              <>
                <View className="flex-1 gap-6 items-center justify-center">
                  <Text emphasized title className="text-white text-center">
                    {t("Level up your Exa Card")}
                  </Text>
                  <Text footnote className="text-white text-center">
                    {t("Move from Visa Platinum to Visa Signature and unlock premium benefits and perks.")}
                  </Text>
                </View>
                <View className="gap-6">
                  <View className="gap-5">
                    <Pressable
                      className="flex-row items-center gap-4 flex-1 justify-start"
                      onPress={() => {
                        setAcknowledged(!acknowledged);
                      }}
                    >
                      <View className="flex-row cursor-pointer">
                        <View
                          className={cn(
                            "w-4 h-4 border-accent border rounded-sm justify-center items-center",
                            acknowledged ? "bg-accent" : "bg-transparent",
                          )}
                        >
                          {acknowledged && <Check size={12} className="text-white" />}
                        </View>
                      </View>
                      <Text className="text-white flex-1" caption>
                        {t(
                          "I understand that my current card will be deactivated. After the upgrade, I’ll need to remove it from my digital wallet and add the new one.",
                        )}
                      </Text>
                    </Pressable>
                    <Button
                      loading={isPending}
                      disabled={!acknowledged || isPending}
                      onPress={() => {
                        if (!acknowledged) return;
                        upgradeCard("DELETED").catch(reportError);
                      }}
                    >
                      <Button.Label>{t("Upgrade Exa Card")}</Button.Label>
                    </Button>
                  </View>
                  <Text onPress={close} className="text-link self-center" emphasized footnote>
                    {t("I’ll upgrade later")}
                  </Text>
                </View>
              </>
            )}
            {isPending && <Pending />}
            {isSuccess && <Success onPress={onSuccess} />}
          </View>
        </ScrollView>
      </SafeView>
    </ModalSheet>
  );
}

function Pending() {
  const { t } = useTranslation();
  return (
    <View className="flex-1 gap-6 items-center">
      <Spinner className="text-white" size="lg" />
      <Text emphasized title3 className="text-white text-center">
        {t("Deactivating current Exa Card")}
      </Text>
    </View>
  );
}

function Success({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="flex-1 justify-between items-center">
      <View className="gap-6 items-center">
        <Check size={40} className="text-link" />
        <View className="gap-3">
          <Text emphasized title3 className="text-white text-center">
            {t("Upgrade successful")}
          </Text>
          <Text footnote className="text-white text-center">
            {t("Your Exa Card is now upgraded to Visa Signature.")}
          </Text>
        </View>
      </View>
      <Button onPress={onPress}>
        <Button.Label>{t("Activate new Exa Card")}</Button.Label>
      </Button>
    </View>
  );
}
