import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import { useIsMutating, useMutation } from "@tanstack/react-query";

import Handoff from "./handoff";
import Questions from "./questions";
import Steps from "./steps";
import useSetupSteps, { type SetupStep } from "./use-setup-steps";
import { X } from "../../generated/icons/x";
import errorToast from "../../utils/error-toast";
import { present, presentArticle } from "../../utils/intercom";
import openBrowser from "../../utils/open-browser";
import { startBusinessKYC } from "../../utils/persona";
import queryClient, { APIError } from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { startApplication, startRampOnboarding } from "../../utils/server";
import { toast } from "../../utils/toast";
import useBack from "../../utils/use-back";
import useBusiness, { kybLink } from "../../utils/use-business";
import useDesktop from "../../utils/use-desktop";
import RampWebView from "../add-funds/ramp-web-view";
import Retry from "../send-funds/retry";
import Footer from "../shared/footer";
import Group from "../shared/group";
import Header from "../shared/header";
import IconButton from "../shared/icon-button";
import InfoSheet from "../shared/info-sheet";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

export default function Setup() {
  const { t } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const [terms, setTerms] = useState<string>();
  const [handoff, setHandoff] = useState<string>();
  const [problem, setProblem] = useState<SetupStep>();
  const [explaining, setExplaining] = useState(false);
  const desktop = useDesktop();
  const steps = useSetupSteps();
  const { card, cardLink, reasons, redirectURL, requirement, tosLink, kycLink, getKYCLink, failed, retry } =
    useBusiness(true);
  const onboarding = useIsMutating({ mutationKey: ["ramp", "onboarding"] }) > 0;
  function close() {
    setTerms(undefined);
  }
  function fail(error: Error) {
    setTerms(undefined);
    if (error instanceof APIError && error.code === 400) {
      switch (error.text) {
        case "bad kyb":
        case "bad kyc":
        case "not started":
        case "processing":
          queryClient.invalidateQueries({ queryKey: ["kyc", "status"], exact: true }).catch(reportError);
          queryClient.invalidateQueries({ queryKey: ["kyc", "panda-business"], exact: true }).catch(reportError);
          return;
        case "email already exists":
          toast.error(t("This email is already registered for transfers. Contact support to continue."));
          reportError(error, { level: "warning" });
          return;
        case "not supported":
        case "not supported chain id":
          toast.error(t("Transfers aren't available for your business yet."));
          reportError(error, { level: "warning" });
          return;
        case "bad request":
          toast.error(t("We couldn't verify your business details. Contact support to continue."));
          reportError(error);
          return;
      }
    }
    errorToast(error, t("We couldn't open the verification. Please try again."));
    reportError(error);
  }
  const application = useMutation({
    mutationKey: ["kyc", "panda-business"],
    async mutationFn() {
      const data = await startApplication();
      if (data.type !== "persona") return kybLink(data);
      const { status } = await startBusinessKYC(data);
      if (status === "error") toast.error(t("We couldn't open the verification. Please try again."));
    },
    onSuccess: (uri) => {
      if (uri) setHandoff(uri);
      queryClient.invalidateQueries({ queryKey: ["kyc", "panda-business"] }).catch(reportError);
    },
    onError: fail,
  });
  const { mutate: continueKYC, isPending: continuingKYC } = useMutation({
    mutationFn: getKYCLink,
    onError: fail,
  });
  const { mutate: onboard } = useMutation({
    mutationKey: ["ramp", "onboarding"],
    mutationFn: (acceptedTermsId: string) => startRampOnboarding({ provider: "bridge", acceptedTermsId }),
    onSuccess: async () => {
      setTerms(undefined);
      const uri = await getKYCLink();
      if (uri) verify(uri);
    },
    onError: fail,
  });
  if (terms) {
    return (
      <SafeView className="size-full bg-background">
        <View className="flex-row px-5 py-4">
          <IconButton icon={X} aria-label={t("Close")} onPress={close} />
        </View>
        <RampWebView
          key={terms}
          uri={terms}
          redirectURL={redirectURL}
          onRedirect={(url) => {
            const acceptedTermsId = new URL(url).searchParams.get("signed_agreement_id");
            if (!acceptedTermsId) {
              fail(new Error("missing signed agreement"));
              return;
            }
            if (!onboarding) onboard(acceptedTermsId);
          }}
          onError={() => {
            fail(new Error("verification webview error"));
          }}
        />
      </SafeView>
    );
  }
  function continueCard() {
    if (application.isPending) return;
    if (cardLink) setHandoff(cardLink);
    else application.mutate();
  }
  function continueTransfers() {
    if (onboarding || continuingKYC) return;
    if (kycLink !== undefined) {
      continueKYC(undefined, {
        onSuccess: (uri) => {
          if (uri) verify(uri);
        },
      });
    } else if (tosLink) setTerms(tosLink);
  }
  const fixes = {
    details: t(
      "Some business or owner details don’t match the documents. Check names, registration and tax ID numbers, and addresses.",
    ),
    documents: t("Some documents are missing or can’t be accepted. Upload them to continue."),
    owners: t("Some owners or directors haven’t passed their ID check. Ask each of them to complete or retry it."),
    ownership: t(
      "We couldn’t confirm who owns and runs your business. Add every owner with 25% or more and the people who run it.",
    ),
    photos: t("Some documents are hard to read. Upload clear, full-color photos or scans."),
    selfie: t("One of the selfies couldn’t be verified. Ask whoever took it to retake it in good light."),
  };
  const actionable = ({ locked, step }: SetupStep) => !locked && (step === "action" || step === "pending");
  const next =
    steps.find((step) => actionable(step) && step.step === "action") ?? steps.find((step) => actionable(step));
  const ready = steps.every(({ step }) => step === "completed");
  const busy = application.isPending ? "card" : onboarding || continuingKYC ? "transfers" : undefined;
  const introduction = ready
    ? t("You can pay with the card and move dollars and euros.")
    : steps.some(({ locked }) => locked)
      ? steps.some(({ step }) => step === "failed" || step === "unavailable")
        ? undefined
        : t("Once we verify your company, you can request the card and open the accounts.")
      : steps.filter(({ step }) => step === "pending").length > 1
        ? t("The card and the bank accounts are reviewed separately. You can start with either.")
        : undefined;
  const issues = card === "action" && !steps.some(({ id, locked }) => id === "card" && locked) ? reasons : [];
  const action = next && !failed && (
    <Button loading={!!busy} onPress={next.id === "card" ? continueCard : continueTransfers}>
      <Button.Label>
        {next.step === "action"
          ? next.id === "card"
            ? t("Fix card verification")
            : t("Fix account verification")
          : next.id === "transfers"
            ? t("Open accounts")
            : requirement === "terms"
              ? t("Accept the card terms")
              : requirement === "representative"
                ? t("Add card user")
                : t("Request the card")}
      </Button.Label>
    </Button>
  );
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Your business")}
        onBack={() => {
          back(() => {
            router.replace("/(main)/(tabs)");
          });
        }}
      />
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerClassName="gap-8 pt-4 pb-8">
        {!desktop && (
          <View className="gap-3 px-5">
            <Text title emphasized role="heading">
              {ready ? t("Your business account is ready") : t("Set up your business account")}
            </Text>
            {introduction && (
              <Text footnote className="text-muted">
                {introduction}
              </Text>
            )}
          </View>
        )}
        {failed ? (
          <View className="px-5">
            <Retry
              message={t("Couldn't load your verification status.")}
              onRetry={() => {
                retry().catch(reportError);
              }}
            />
          </View>
        ) : (
          <View>
            <Steps
              busy={busy}
              onPress={(step) =>
                step.step === "failed" || step.step === "unavailable"
                  ? () => {
                      setProblem(step);
                      setExplaining(true);
                    }
                  : step.step === "completed" && !step.locked && step.id !== "profile"
                    ? () => {
                        router.navigate(step.id === "card" ? "/card" : "/add-funds");
                      }
                    : actionable(step)
                      ? step.id === "card"
                        ? continueCard
                        : step.id === "transfers"
                          ? continueTransfers
                          : undefined
                      : undefined
              }
            />
          </View>
        )}
        {desktop && action && <View className="items-start px-5">{action}</View>}
        {issues.length > 0 && (
          <Group className="mt-0 px-5" title={t("What you need to fix")}>
            <View className="gap-3 px-4 py-3">
              {issues.map((reason) => (
                <Text key={reason} footnote>
                  {fixes[reason]}
                </Text>
              ))}
              <TextButton
                footnote
                align="start"
                onPress={() => {
                  presentArticle("18925764").catch(reportError);
                }}
              >
                {t("Read more in the help center")}
              </TextButton>
            </View>
          </Group>
        )}
        <Questions />
      </ScrollView>
      {!desktop && action && <Footer>{action}</Footer>}
      <Handoff
        open={!!handoff}
        onClose={() => {
          setHandoff(undefined);
        }}
        onContinue={() => {
          if (handoff) openBrowser(handoff).catch(reportError);
          setHandoff(undefined);
        }}
      />
      <InfoSheet
        open={explaining}
        title={problem?.title ?? ""}
        onClose={() => {
          setExplaining(false);
        }}
      >
        <Text subHeadline>{problem?.subtitle}</Text>
        <TextButton
          footnote
          align="start"
          onPress={() => {
            presentArticle(problem?.step === "failed" ? "18925764" : "18925746").catch(reportError);
          }}
        >
          {t("Read more in the help center")}
        </TextButton>
        <Button
          onPress={() => {
            setExplaining(false);
            present().catch(reportError);
          }}
        >
          <Button.Label>{t("Talk to support")}</Button.Label>
        </Button>
      </InfoSheet>
    </SafeView>
  );
}

function verify(uri: string) {
  if (!uri.startsWith("https://")) {
    reportError(new Error("unsupported verification link"));
    return;
  }
  if (Platform.OS === "web") window.location.assign(uri);
  else openBrowser(uri).catch(reportError);
}
