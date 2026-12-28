import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { BadgeCheck } from "../../generated/icons/badge-check";
import { Check } from "../../generated/icons/check";
import { CircleAlert } from "../../generated/icons/circle-alert";
import { FileText } from "../../generated/icons/file-text";
import countryName from "../../utils/countries";
import errorToast from "../../utils/error-toast";
import { newMessage, presentArticle } from "../../utils/intercom";
import reportError from "../../utils/report-error";
import { getIdentity } from "../../utils/server";
import useBack from "../../utils/use-back";
import useBeginKYC from "../../utils/use-begin-kyc";
import useDesktop from "../../utils/use-desktop";
import useKYC from "../../utils/use-kyc";
import Footer from "../shared/footer";
import Group, { GroupRow } from "../shared/group";
import Header from "../shared/header";
import Hero from "../shared/hero";
import SafeView from "../shared/safe-view";
import Skeleton from "../shared/skeleton";
import Button from "../shared/styled-button";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

export default function Identity() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const desktop = useDesktop();
  const { isFetched, status } = useKYC();
  const { mutate: beginKYC, isPending } = useBeginKYC();
  const { data: identity, isLoading } = useQuery({
    queryKey: ["kyc", "identity"],
    queryFn: getIdentity,
    enabled: status === "approved",
  });
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Identity")}
        onBack={() => {
          back(() => {
            router.dismissTo("/(main)/(tabs)");
          });
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="px-5 pt-4 pb-6" showsVerticalScrollIndicator={false}>
        {isFetched ? (
          status === "pending" ? (
            <>
              <Text title emphasized role="heading" className="max-w-70 pb-3">
                {t("Let's check it's you")}
              </Text>
              <Text footnote className="text-muted">
                {t("You need it for the card, banks and QR payments. It takes about 3 minutes.")}
              </Text>
              <Group title={t("Have at hand")}>
                <GroupRow icon={Check} title={t("Your ID or passport")} />
                <GroupRow icon={Check} title={t("A selfie in good light")} />
              </Group>
              <View className="mt-4">
                <TextButton
                  align={desktop ? "start" : "center"}
                  footnote
                  onPress={() => {
                    presentArticle("9448693").catch(reportError);
                  }}
                >
                  {t("How it works")}
                </TextButton>
              </View>
            </>
          ) : status === "approved" ? (
            <>
              <Hero
                tone="success"
                icon={BadgeCheck}
                title={t("Identity verified")}
                description={t("You can use the card, send to banks and pay with QR.")}
              />
              {(identity ?? isLoading) && (
                <Group className="mt-0">
                  {[
                    { title: t("Name"), value: identity?.name },
                    {
                      title: t("Document"),
                      value: identity?.document && t("Ends in {{lastFour}}", { lastFour: identity.document }),
                    },
                    {
                      title: t("Country"),
                      value: identity?.country && (countryName(identity.country, language) ?? identity.country),
                    },
                  ]
                    .filter(({ value }) => isLoading || value)
                    .map(({ title, value }) => (
                      <GroupRow
                        key={title}
                        title={title}
                        value={value}
                        trailing={isLoading ? <Skeleton width={96} height={16} /> : undefined}
                      />
                    ))}
                </Group>
              )}
              <Text footnote className="my-3 text-center text-muted">
                {t("Did any of your details change? Write to us and we'll update them.")}
              </Text>
              <Support message={t("I want to update my personal details")} />
            </>
          ) : status === "review" ? (
            <Hero
              icon={FileText}
              title={t("We're reviewing your identity")}
              description={t("It usually takes a few minutes and can take up to 3 business days. We'll let you know.")}
            />
          ) : (
            <>
              <Hero
                tone="danger"
                icon={CircleAlert}
                title={t("We couldn’t verify your identity")}
                description={t("A detail may be missing or wrong. Support can tell you what happened.")}
              />
              <Support message={t("My identity verification failed. Can you help me?")} />
            </>
          )
        ) : (
          <View className="items-center gap-3 py-7">
            <Skeleton width={72} height={72} radius="round" />
            <Skeleton width={180} height={20} />
            <Skeleton width={260} height={16} />
          </View>
        )}
      </ScrollView>
      {isFetched && status === "pending" && (
        <Footer className="web:desktop:items-start">
          <Button
            loading={isPending}
            onPress={() => {
              beginKYC(undefined, {
                onSuccess(result) {
                  if (result.status === "complete") router.dismissTo("/(main)/(tabs)");
                },
                onError(error) {
                  errorToast(error, t("We couldn't open the verification. Please try again."));
                  reportError(error);
                },
              });
            }}
          >
            <Button.Label>{t("Start")}</Button.Label>
          </Button>
        </Footer>
      )}
    </SafeView>
  );
}

function Support({ message }: { message: string }) {
  const { t } = useTranslation();
  return (
    <Button
      variant="secondary"
      className="web:desktop:self-center"
      onPress={() => {
        newMessage(message).catch(reportError);
      }}
    >
      <Button.Label>{t("Talk to support")}</Button.Label>
    </Button>
  );
}
