import React, { useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import CreditLine from "./CreditLine";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { presentArticle } from "../../utils/intercom";
import { refreshNetworks } from "../../utils/networkOptions";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import PaymentSheet from "../pay/PaymentSheet";
import RolloverIntroSheet from "../pay/RolloverIntroSheet";
import UpcomingPayments from "../pay/UpcomingPayments";
import IconButton from "../shared/IconButton";
import RefreshControl from "../shared/RefreshControl";
import SafeView from "../shared/SafeView";
import Text from "../shared/Text";

export default function Loans() {
  const { t } = useTranslation();
  const router = useRouter();
  const [rolloverIntro, setRolloverIntro] = useState<{ chainId: number; maturity: string }>();
  return (
    <SafeView className="size-full pb-0 bg-background">
      <View className="size-full bg-background">
        <View className="absolute top-0 h-1/2 bg-background inset-x-0" />
        <ScrollView
          ref={loansScrollReference}
          className="flex-1"
          contentContainerClassName="grow"
          contentContainerStyle={{ backgroundColor: "backgroundMild" }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              onRefresh={() =>
                Promise.all([refreshNetworks(), queryClient.invalidateQueries({ queryKey: ["activity"], exact: true })])
              }
            />
          }
        >
          <>
            <View className="bg-background p-4">
              <View className="pb-2 gap-5">
                <View className="flex-row items-center justify-between">
                  <IconButton
                    icon={ArrowLeft}
                    aria-label={t("Back")}
                    onBack={() => {
                      if (router.canGoBack()) {
                        router.back();
                      } else {
                        router.dismissTo("/defi");
                      }
                    }}
                  />
                  <Text emphasized subHeadline className="text-center">
                    {t("Exactly Protocol")}
                  </Text>
                  <IconButton
                    icon={CircleHelp}
                    className="text-muted"
                    aria-label={t("Help")}
                    onPress={() => {
                      presentArticle("11541409").catch(reportError);
                    }}
                  />
                </View>
                <Text subHeadline className="text-muted">
                  {t(
                    "Get fixed-interest funding using your assets as collateral, no credit check needed. Choose an amount and repayment plan to receive USDC.",
                  )}
                </Text>
              </View>
            </View>
            <View className="gap-8 p-4">
              <CreditLine />
              <UpcomingPayments
                onSelect={(maturity, chainId) =>
                  router.setParams({ maturity: String(maturity), chainId: String(chainId) })
                }
              />
            </View>
            <View className="flex-row gap-4 items-start p-4 flex-wrap">
              <Text caption2 className="text-subtle">
                {t(
                  "You are accessing a decentralized protocol using your crypto as collateral. The Exa App does not issue funding or provide credit. No credit checks or intermediaries are involved.",
                )}
              </Text>
            </View>
            <PaymentSheet onRolloverIntro={setRolloverIntro} />
            <RolloverIntroSheet payment={rolloverIntro} onClose={() => setRolloverIntro(undefined)} />
          </>
        </ScrollView>
      </View>
    </SafeView>
  );
}

export const loansScrollReference: RefObject<null | React.ComponentRef<typeof ScrollView>> = { current: null };
