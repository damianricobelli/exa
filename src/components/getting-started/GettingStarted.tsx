import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import { useBytecode } from "wagmi";

import chain from "@exactly/common/generated/chain";

import Step from "./Step";
import { ArrowDownToLine } from "../../generated/icons/ArrowDownToLine";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { CreditCard } from "../../generated/icons/CreditCard";
import { IdCard } from "../../generated/icons/IdCard";
import errorToast from "../../utils/errorToast";
import { newMessage, presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useBeginKYC from "../../utils/useBeginKYC";
import useKYC from "../../utils/useKYC";
import useOnboardingSteps from "../../utils/useOnboardingSteps";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import cn from "../../utils/cn";

export default function GettingStarted() {
  const { t } = useTranslation();
  const router = useRouter();
  const { address: account } = useAccount();
  const { data: bytecode } = useBytecode({ address: account, chainId: chain.id, query: { enabled: !!account } });
  const { status: kyc, error, isFetched } = useKYC();
  const { mutate: beginKYC, isPending: beginning } = useBeginKYC();
  const steps = useOnboardingSteps({ kyc, isDeployed: !!bytecode });
  const currentStep = steps.find(({ status }) => status === "pending");
  const done = !currentStep && kyc === "approved";
  const header = isFetched && !error ? currentStep : undefined;
  return (
    <SafeView
      className={cn("size-full", header ? "bg-accent-soft" : "bg-background")}
      {...(!done && { paddingBottom: "s0" })}
    >
      <View className="gap-5 size-full">
        <View className="gap-5 p-4 pb-0">
          <View className="flex-row gap-3 justify-around items-center">
            <View className="absolute left-0">
              <IconButton
                icon={ArrowLeft}
                aria-label={t("Back")}
                onBack={() => {
                  if (router.canGoBack()) {
                    router.back();
                  } else {
                    router.dismissTo("/(main)/(home)");
                  }
                }}
              />
            </View>
            <Text emphasized subHeadline>
              {t("Getting started")}
            </Text>
          </View>
        </View>
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerClassName="grow">
          {header && (
            <CurrentStep id={header.id} approved={kyc === "approved"} beginKYC={beginKYC} beginning={beginning} />
          )}
          <View className={cn("bg-background px-6 pt-10 gap-8 flex-1", done ? "pb-6" : "pb-10")}>
            {done ? (
              <>
                <View className="flex-1 justify-center gap-4">
                  <Text emphasized title3 className="text-link text-center">
                    {t("Activate your new Exa Card")}
                  </Text>
                  <Text subHeadline className="text-muted text-center">
                    {t("Almost there! Activate your Exa Card to start spending your onchain assets instantly.")}
                  </Text>
                </View>
                <Button
                  onPress={() => {
                    router.dismissTo({ pathname: "/card", params: { activate: "true" } });
                  }}
                >
                  <Button.Label>{t("Activate Exa Card")}</Button.Label>
                </Button>
              </>
            ) : (
              <>
                <View className="gap-4">
                  <Text emphasized headline>
                    {t("Remaining steps")}
                  </Text>
                  <Text footnote className="text-muted">
                    {t("You’re almost set to start using the Exa Card")}
                  </Text>
                </View>
                <View className="gap-4">
                  {steps.map(({ id, status, title }) => (
                    <Step
                      key={id}
                      title={t(title, { chain: chain.name })}
                      status={status}
                      tag={
                        status === "review"
                          ? t("IN REVIEW")
                          : status === "failed"
                            ? t("VERIFICATION FAILED")
                            : undefined
                      }
                      {...(id === "verify-identity" && {
                        icon: <IdCard size={20} strokeWidth={2} className="text-link" />,
                        description:
                          status === "review"
                            ? t("We’re reviewing the documents you submitted. This usually takes 2 to 3 business days.")
                            : status === "failed"
                              ? t(
                                  "This may be due to missing or incorrect information. Please contact support to resolve it.",
                                )
                              : t(
                                  "To enable the Exa Card, we need to verify your identity and that you’re 18 or older.",
                                ),
                        action: status === "failed" ? t("Contact support") : t("Learn more about KYC process"),
                        onPress: () => {
                          (status === "failed"
                            ? newMessage(t("My identity verification failed. Can you help me?"))
                            : presentArticle("9448693")
                          ).catch(reportError);
                        },
                      })}
                      {...(id === "add-funds" && {
                        icon: <ArrowDownToLine size={20} strokeWidth={2} className="text-link" />,
                        description:
                          kyc === "approved"
                            ? t("Transfer from your bank, or deposit digital assets on {{chain}}.", {
                                chain: chain.name,
                              })
                            : t(
                                "Your Exa Card only works with funds on this network. Deposits on other networks won’t count until they’re bridged.",
                              ),
                        action: t("Learn more about collateral"),
                        onPress: () => {
                          presentArticle("8950805").catch(reportError);
                        },
                      })}
                    />
                  ))}
                </View>
              </>
            )}
          </View>
        </ScrollView>
      </View>
    </SafeView>
  );
}

function CurrentStep({
  id,
  approved,
  beginKYC,
  beginning,
}: {
  approved: boolean;
  beginKYC: ReturnType<typeof useBeginKYC>["mutate"];
  beginning: boolean;
  id: "add-funds" | "create-account" | "verify-identity";
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const addFunds = id === "add-funds";
  return (
    <View className="gap-8 border-b border-b-accent p-4">
      <View className="gap-4">
        <View>
          {addFunds ? <ArrowDownToLine size={32} className="text-link" /> : <IdCard size={32} className="text-link" />}
        </View>
        <Text emphasized title3 className="text-link">
          {addFunds
            ? approved
              ? t("Add funds to activate your Exa Card")
              : t("Add funds on {{chain}}", { chain: chain.name })
            : t("Verify your identity")}
        </Text>
      </View>
      <View>
        <Text subHeadline className="text-muted">
          {addFunds
            ? approved
              ? t(
                  "Bank transfers arrive as USDC automatically. Digital assets need to be sent on {{chain}}. Deposits on other networks won’t count until they’re bridged.",
                  { chain: chain.name },
                )
              : t(
                  "Your Exa Card only works with funds on this network. Deposits on other networks won’t count until they’re bridged.",
                )
            : t(
                "Verifying your identity grants you access to our onchain Exa Card, enabling you to easily spend your digital assets. You must be 18 or older to get the card.",
              )}
        </Text>
      </View>
      <View>
        <Button
          className="mt-4 mb-6"
          loading={beginning}
          disabled={beginning}
          onPress={() => {
            if (addFunds) {
              router.push("/add-funds");
              return;
            }
            beginKYC(undefined, {
              onSuccess(result) {
                if (result.status === "complete") router.dismissTo("/(main)/(home)");
              },
              onError(error) {
                errorToast(error, t("Error verifying identity"), { duration: 1000 });
                reportError(error);
              },
            });
          }}
        >
          <Button.Label>{addFunds ? t("Add funds") : t("Begin verifying")}</Button.Label>
        </Button>
      </View>
    </View>
  );
}
