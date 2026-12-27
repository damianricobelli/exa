import React, { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";

import { toast } from "../../utils/toast";
import { useQuery } from "@tanstack/react-query";
import { safeParse } from "valibot";
import { encodeFunctionData, formatUnits } from "viem";

import chain, { marketUSDCAddress } from "@exactly/common/generated/chain";
import ProposalType from "@exactly/common/ProposalType";
import { Address } from "@exactly/common/validation";
import { WAD } from "@exactly/lib";

import ReferenceSheet from "./ReferenceSheet";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Check } from "../../generated/icons/Check";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { Info } from "../../generated/icons/Info";
import { TriangleAlert } from "../../generated/icons/TriangleAlert";
import { bridgeFee, bridgeFiatCurrencies, bridgeRails, getSymbol } from "../../utils/currencies";
import { presentArticle } from "../../utils/intercom";
import parseAmount from "../../utils/parseAmount";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import sameName from "../../utils/sameName";
import { APIError, getRampQuote, listExternalAccounts } from "../../utils/server";
import useAccount from "../../utils/useAccount";
import useCover from "../../utils/useCover";
import useIsBusiness from "../../utils/useIsBusiness";
import useSend from "../../utils/useSend";
import useSimulateProposal from "../../utils/useSimulateProposal";
import useSingleMutation from "../../utils/useSingleMutation";
import exa from "../../utils/wagmi/exa";
import AssetLogo from "../shared/AssetLogo";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import ExaSpinner from "../shared/Spinner";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import cn from "../../utils/cn";

function isFiatCurrency(value: string): value is (typeof bridgeFiatCurrencies)[number] {
  return (bridgeFiatCurrencies as readonly string[]).includes(value);
}

const MINIMUM_USDC = 10;

export default function Review() {
  const business = useIsBusiness();
  const { t } = useTranslation();
  const router = useRouter();
  const { currency, provider, contactId, amount: amountParameter } = useLocalSearchParams();
  const [openReference, setOpenReference] = useState(false);
  const currencyString = typeof currency === "string" ? currency : "";
  const contactString = typeof contactId === "string" ? contactId : "";
  const fiatCurrency = isFiatCurrency(currencyString) ? currencyString : undefined;
  const providerString = typeof provider === "string" ? provider : "";
  const amount = parseAmount(typeof amountParameter === "string" ? amountParameter : "0");
  const ready = !!fiatCurrency && !!contactString && amount > 0n && providerString === "bridge";
  const symbol = getSymbol(currencyString);

  const { data: recipients } = useQuery({
    queryKey: ["ramp", "external-accounts"],
    queryFn: listExternalAccounts,
  });
  const recipient = recipients?.find((account) => account.id === contactString);

  const { data: quote, error: quoteError } = useQuery({
    queryKey: ["ramp", "quote", "offramp", { currency: fiatCurrency, externalAccountId: contactString }],
    queryFn: () => {
      if (!fiatCurrency || !contactString) throw new Error("invalid params");
      return getRampQuote({
        provider: "bridge",
        direction: "off",
        currency: fiatCurrency,
        externalAccountId: contactString,
      });
    },
    enabled: ready,
  });
  const buy = quote?.quote?.buy;
  const rate = buy ? parseAmount(buy, 18) : undefined;
  const usdcAmount = rate ? (amount * WAD + rate - 1n) / rate : undefined;
  const depositInfo = quote?.depositInfo[0];
  const depositResult = depositInfo && "address" in depositInfo ? safeParse(Address, depositInfo.address) : undefined;
  const depositAddress = depositResult?.success ? depositResult.output : undefined;
  const reference = depositInfo && "reference" in depositInfo ? depositInfo.reference : undefined;
  const rail = depositInfo && "rail" in depositInfo ? depositInfo.rail : undefined;
  const missingTransfer = quoteError instanceof APIError && quoteError.text === "transfer not found";

  const { address: userAddress } = useAccount({ config: exa });
  const { request: proposeSimulation } = useSimulateProposal({
    account: userAddress,
    chainId: chain.id,
    amount: usdcAmount,
    market: marketUSDCAddress,
    proposalType: ProposalType.Withdraw,
    receiver: depositAddress,
    enabled: !!userAddress && !!depositAddress && !!usdcAmount,
  });

  const { sendCalls, submitted, status, queryKey } = useSend(chain.id, {
    key: ["withdraw", userAddress, currencyString, contactString, String(amount)],
  });
  const transfer = useSingleMutation({
    mutationFn: async () => {
      if (!submitted && !proposeSimulation) throw new Error("propose not ready");
      const receipt = await sendCalls(
        submitted || !proposeSimulation
          ? []
          : [{ to: proposeSimulation.address, data: encodeFunctionData(proposeSimulation) }],
      );
      return receipt?.transactionHash;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity"] }).catch(reportError);
    },
    onError: (error) => {
      reportError(error);
      if (queryClient.getQueryData(queryKey)) return;
      toast.error(t("Transfer failed"), { duration: 3000 });
    },
  });

  const sending = transfer.isPending || status.isFetching;
  const sent = transfer.isSuccess || status.data?.status === "success";
  const focused = useIsFocused();
  useCover(focused && (sending || sent || !!submitted));

  if (!ready) return <Redirect href="/send-funds" />;

  const recipientName = recipient?.verifiedName ?? recipient?.ownerName ?? t("beneficiary");
  const recipientValid = !!recipient && recipient.currency === currencyString && recipient.addressValid !== false;
  const meetsMinimum = usdcAmount !== undefined && usdcAmount >= parseAmount(String(MINIMUM_USDC), 6);

  const failed = !!status.data && !sent && !submitted && !transfer.isError;
  if (sending || sent || submitted) {
    const unconfirmed = !sending && !sent;
    return (
      <View className="size-full bg-background">
        <SafeView className="size-full">
          <View className="gap-6 size-full p-4 justify-between">
            <View className="flex-1 justify-center items-center gap-6">
              <View
                className={cn(
                  "items-center justify-center rounded-xl size-20",
                  sent ? "bg-success-soft" : "bg-surface-secondary",
                )}
              >
                {sent ? (
                  <Check size={32} className="text-success" strokeWidth={2.5} />
                ) : (
                  <ExaSpinner size="lg" className="text-foreground" />
                )}
              </View>

              <View className="gap-2 items-center">
                <Text headline>
                  <Trans
                    i18nKey={
                      sent
                        ? "Sent to <em>{{recipient}}</em>"
                        : unconfirmed
                          ? "Couldn't confirm send to <em>{{recipient}}</em>"
                          : "Sending to <em>{{recipient}}</em>"
                    }
                    values={{ recipient: recipientName }}
                    components={{ em: <Text headline emphasized /> }}
                  />
                </Text>
                <Text title emphasized>
                  {`${symbol}${Number(formatUnits(amount, 6)).toFixed(2)}`}
                </Text>
                <View className="flex-row gap-1 items-center">
                  <AssetLogo symbol="USDC" width={16} height={16} />
                  <Text footnote className="text-muted">
                    {usdcAmount === undefined ? "—" : Number(formatUnits(usdcAmount, 6)).toFixed(2)}
                  </Text>
                </View>
              </View>
            </View>

            {unconfirmed ? (
              <View className="gap-2 items-center">
                <Button
                  onPress={() => {
                    transfer.mutate();
                  }}
                >
                  <Button.Label>{t("Check status")}</Button.Label>
                </Button>
                <Text
                  className="text-link"
                  emphasized
                  footnote
                  onPress={() => {
                    router.dismissTo("/(main)/(home)");
                  }}
                >
                  {t("Close")}
                </Text>
              </View>
            ) : sent ? (
              <View className="gap-2 items-center">
                <Button
                  onPress={() => {
                    router.dismissTo("/activity");
                  }}
                >
                  <Button.Label>{t("View pending requests")}</Button.Label>
                </Button>
                <Text
                  className="text-link"
                  emphasized
                  footnote
                  onPress={() => {
                    router.dismissTo("/(main)/(home)");
                  }}
                >
                  {t("Close")}
                </Text>
              </View>
            ) : (
              <View className="flex-row w-full bg-surface-secondary px-4 py-4 rounded-xl justify-between items-center">
                <Text footnote className="text-muted">
                  {t("Processing transfer...")}
                </Text>
                <ExaSpinner className="text-muted" />
              </View>
            )}
          </View>
        </SafeView>
      </View>
    );
  }

  return (
    <SafeView className="size-full bg-background">
      <View className="gap-6 size-full p-4">
        <View className="flex-row gap-3 justify-between items-center">
          <IconButton
            icon={ArrowLeft}
            aria-label={t("Back")}
            onBack={() => {
              if (router.canGoBack()) router.back();
              else {
                router.replace({
                  pathname: "/send-funds/send-amount",
                  params: {
                    currency: currencyString,
                    provider: providerString,
                    contactId: contactString,
                    amount: String(amountParameter),
                  },
                });
              }
            }}
          />
          <Text emphasized subHeadline>
            {t("Review and confirm")}
          </Text>
          <IconButton
            icon={CircleHelp}
            aria-label={t("Help")}
            onPress={() => {
              presentArticle(business ? "18925774" : "8950801").catch(reportError);
            }}
          />
        </View>

        <ScrollView className="flex-1">
          <View className="flex-1">
            <ReviewRow
              label={t("Send")}
              value={<Text emphasized>{`${symbol}${Number(formatUnits(amount, 6)).toFixed(2)}`}</Text>}
            />
            <ReviewRow
              label={t("To")}
              value={
                <View className="items-end gap-0.5">
                  <Text emphasized>{recipient?.verifiedName ?? recipient?.ownerName ?? "—"}</Text>
                  <Text emphasized>{recipient?.verifiedBank ?? recipient?.bankName ?? t("Bank account")}</Text>
                  {recipient?.verifiedName && !sameName(recipient.verifiedName, recipient.ownerName) && (
                    <Text caption className="text-muted">
                      {t("Saved as {{name}}", { name: recipient.ownerName })}
                    </Text>
                  )}
                  {(recipient?.currency === "BRL" || recipient?.currency === "MXN") && !recipient.verifiedName && (
                    <Text caption className="text-warning">
                      {t("Name not confirmed by the bank")}
                    </Text>
                  )}
                </View>
              }
            />
            {rail && <ReviewRow label={t("Transfer type")} value={<Text emphasized>{bridgeRails[rail].label}</Text>} />}
            {reference && (
              <ReviewRow
                label={t("Reference")}
                value={
                  <View className="flex-row gap-1 items-center flex-1 justify-end">
                    <Text emphasized className="shrink text-right">
                      {reference}
                    </Text>
                    <IconButton
                      icon={Info}
                      size={16}
                      className="text-link"
                      aria-label={t("More info")}
                      onPress={() => {
                        setOpenReference(true);
                      }}
                    />
                  </View>
                }
              />
            )}
            <ReviewRow
              label={t("Transfer fee")}
              value={
                <View className="flex-row gap-1 items-center">
                  <Text emphasized className="line-through text-muted">
                    {rail ? bridgeRails[rail].fee : bridgeFee(currencyString)}
                  </Text>
                  <Text emphasized className="text-success">
                    {t("Free")}
                  </Text>
                </View>
              }
            />
            <ReviewRow
              label={t("Total")}
              value={
                <View className="flex-row gap-1 items-center">
                  <AssetLogo symbol="USDC" width={20} height={20} />
                  <Text emphasized>
                    {usdcAmount === undefined ? "—" : Number(formatUnits(usdcAmount, 6)).toFixed(2)}
                  </Text>
                </View>
              }
            />
          </View>
        </ScrollView>

        {failed && (
          <View className="flex-row gap-2 items-start">
            <TriangleAlert size={16} className="text-danger" />
            <Text className="text-muted flex-1" caption>
              {t("Transfer failed")}
            </Text>
          </View>
        )}

        {missingTransfer && (
          <View className="flex-row gap-2 items-start">
            <TriangleAlert size={16} className="text-danger" />
            <Text className="text-muted flex-1" caption>
              {t(
                "The transfer details saved for this contact aren't available. To send to them, delete the contact and add their account details again.",
              )}
            </Text>
          </View>
        )}

        <Button
          onPress={() => {
            transfer.mutate();
          }}
          disabled={!proposeSimulation || !recipientValid || !meetsMinimum || missingTransfer}
        >
          <Button.Label>{t("Confirm and send")}</Button.Label>
        </Button>
      </View>

      <ReferenceSheet
        open={openReference}
        currency={currencyString}
        provider={providerString}
        onClose={() => {
          setOpenReference(false);
        }}
      />
    </SafeView>
  );
}

function ReviewRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <View className="flex-row py-4 border-b border-b-border justify-between items-start">
      <Text className="text-subtle">{label}</Text>
      {value}
    </View>
  );
}
