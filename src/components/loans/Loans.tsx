import React, { useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import CreditLine from "./CreditLine";
import { refreshNetworks } from "../../utils/networkOptions";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import PaymentSheet from "../pay/PaymentSheet";
import RolloverIntroSheet from "../pay/RolloverIntroSheet";
import UpcomingPayments from "../pay/UpcomingPayments";
import Header from "../shared/Header";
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
        <ScrollView
          ref={loansScrollReference}
          className="flex-1"
          contentContainerClassName="grow"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              onRefresh={() => {
                queryClient.invalidateQueries({ queryKey: ["activity"], exact: true }).catch(reportError);
                return refreshNetworks();
              }}
            />
          }
        >
          <>
            <View className="p-4 pb-0">
              <View>
                <Header
                  className="-mt-2 px-0 py-0"
                  title={t("Borrow")}
                  article="11541409"
                  onBack={() => {
                    if (router.canGoBack()) {
                      router.back();
                    } else {
                      router.dismissTo("/defi");
                    }
                  }}
                />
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
