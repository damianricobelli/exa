import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { parse } from "valibot";
import { formatUnits } from "viem";
import { useBytecode } from "wagmi";

import chain from "@exactly/common/generated/chain";

import AmountSelector from "./AmountSelector";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Check } from "../../generated/icons/Check";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { TriangleAlert } from "../../generated/icons/TriangleAlert";
import { presentArticle } from "../../utils/intercom";
import Loan from "../../utils/Loan";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useAsset from "../../utils/useAsset";
import useDraft from "../../utils/useDraft";
import useInsets from "../../utils/useInsets";
import useMarkets from "../../utils/useMarkets";
import Checkbox from "../shared/Checkbox";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Amount() {
  const router = useRouter();
  const insets = useInsets();
  const { address } = useAccount();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { data: bytecode } = useBytecode({ address, chainId: chain.id, query: { enabled: !!address } });
  const { markets } = useMarkets({ enabled: !!bytecode });
  const { market, amount: preset } = parse(Loan, useLocalSearchParams());
  const { market: asset, borrowAvailable } = useAsset(market);

  const restored = useDraft(`loan/amount/${String(market)}`, (): { acknowledged: boolean; amount: bigint } => ({
    acknowledged,
    amount,
  }));
  const [acknowledged, setAcknowledged] = useState(restored?.acknowledged ?? false);
  const [amount, setAmount] = useState(restored?.amount ?? preset ?? 0n);

  const warning = amount > 0n && amount >= (borrowAvailable * 75n) / 100n;
  const insufficient = amount > borrowAvailable;
  const disabled = amount <= 0n || insufficient || (warning && !acknowledged);

  if (!market || (markets && !asset)) return <Redirect href="/loan" />;
  return (
    <SafeView className="size-full pb-0" keyboard>
      <View className="p-4 flex-row gap-3 pb-4 justify-between items-center">
        <IconButton
          icon={ArrowLeft}
          aria-label={t("Back")}
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
              return;
            }
            router.replace("/loan");
          }}
        />
        <IconButton
          icon={CircleHelp}
          aria-label={t("Help")}
          onPress={() => {
            presentArticle("11541409").catch(reportError);
          }}
        />
      </View>
      <ScrollView
        className="bg-background"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="grow"
        contentContainerStyle={{ paddingBottom: insets.bottom }}
      >
        <View className="p-4 gap-4 flex-1 justify-between">
          <View className="gap-4">
            <View className="gap-8">
              <View className="gap-3">
                <Text emphasized body>
                  {t("Select amount")}
                </Text>
                {markets && asset && (
                  <View className="flex-row items-center gap-1">
                    <Text footnote className="text-subtle">
                      {t("Available funding")}
                      {": "}
                      {Number(formatUnits(borrowAvailable, asset.decimals)).toLocaleString(language, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </Text>
                    <IconButton
                      icon={CircleHelp}
                      size={16}
                      className="text-muted"
                      aria-label={t("Available funding info")}
                      onPress={() => {
                        presentArticle("11550408").catch(reportError);
                      }}
                    />
                  </View>
                )}
              </View>
              <AmountSelector
                market={market}
                value={amount}
                warning={warning}
                onChange={(value) => {
                  setAmount(value);
                  setAcknowledged(false);
                }}
              />

              {insufficient && (
                <View className="flex-row gap-2 flex-1 items-center">
                  <TriangleAlert size={16} className="text-danger" />
                  <Text className="text-muted flex-1" caption>
                    {t("You’re trying to borrow more than your collateral allows. Please enter a lower amount.")}
                  </Text>
                </View>
              )}
            </View>
          </View>
          <View className="gap-5">
            {warning && !insufficient && (
              <Pressable
                className="flex-row gap-2 flex-1 items-center"
                onPress={() => {
                  setAcknowledged(!acknowledged);
                }}
              >
                <Checkbox checked={acknowledged} />
                <Text className="text-muted flex-1" caption>
                  {t("I acknowledge the risks of borrowing this much against my collateral.")}
                </Text>
              </Pressable>
            )}
            <Button
              onPress={() => {
                router.push({
                  pathname: "/loan/installments",
                  params: { market, amount: String(amount) },
                });
              }}
              variant={warning && acknowledged ? "danger-soft" : "primary"}
              disabled={disabled}
            >
              <Button.Label>{t("Continue")}</Button.Label>
            </Button>
          </View>
        </View>
      </ScrollView>
    </SafeView>
  );
}
