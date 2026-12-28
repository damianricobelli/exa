import React, { use, useCallback, useEffect, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";

import { startNewTrace } from "@sentry/browser";
import { startInactiveSpan, startSpan, withActiveSpan, type Span } from "@sentry/react-native";
import { CancelledError, useMutation, useQuery } from "@tanstack/react-query";
import { useBytecode } from "wagmi";

import chain from "@exactly/common/generated/chain";

import CardActivation from "./card-activation";
import CardDetails from "./card-details";
import CardLimits from "./card-limits";
import CardPIN from "./card-pin";
import ExaCard from "./exa-card/exa-card";
import SpendingLimit from "./spending-limit";
import Support from "./support";
import TimeoutSheet from "./timeout-sheet";
import { CreditCard } from "../../generated/icons/credit-card";
import { EyeOff } from "../../generated/icons/eye-off";
import { Hash } from "../../generated/icons/hash";
import { Snowflake } from "../../generated/icons/snowflake";
import errorToast from "../../utils/error-toast";
import { newMessage } from "../../utils/intercom";
import { refreshNetworks } from "../../utils/network-options";
import openBrowser from "../../utils/open-browser";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import {
  APIError,
  createCard,
  isOffboarded,
  setCardStatus,
  type CardActivity,
  type CardDetails as CardDetailsData,
  type CardSecrets,
  type KYCStatus,
} from "../../utils/server";
import { toast } from "../../utils/toast";
import useAccount from "../../utils/use-account";
import useBeginKYC from "../../utils/use-begin-kyc";
import useBusiness from "../../utils/use-business";
import useCardLimit from "../../utils/use-card-limit";
import useDebts from "../../utils/use-debts";
import useDesktop from "../../utils/use-desktop";
import useExaPlugin from "../../utils/use-exa-plugin";
import useIsBusiness from "../../utils/use-is-business";
import useKYC from "../../utils/use-kyc";
import usePendingOperations from "../../utils/use-pending-operations";
import useScrolled from "../../utils/use-scrolled";
import useTabPress from "../../utils/use-tab-press";
import TabBarContext from "../context/tab-bar-context";
import Lead from "../desktop/lead";
import Legal from "../desktop/legal";
import Page from "../desktop/page";
import Split from "../desktop/split";
import Action from "../shared/action";
import InfoAlert from "../shared/info-alert";
import InfoSheet from "../shared/info-sheet";
import InstallmentRow from "../shared/installment-row";
import LatestActivity from "../shared/latest-activity";
import NextPurchasesRow from "../shared/next-purchases-row";
import PluginUpgrade from "../shared/plugin-upgrade";
import RefreshControl from "../shared/refresh-control";
import SafeView from "../shared/safe-view";
import Section from "../shared/section";
import SensitiveButton from "../shared/sensitive-button";
import Button from "../shared/styled-button";
import Text from "../shared/text";
import TitleBar, { LargeTitle } from "../shared/title-bar";

import type { Credential } from "@exactly/common/validation";

export default function Card() {
  const business = useIsBusiness();
  const desktop = useDesktop();
  const [displayPIN, setDisplayPIN] = useState(false);
  const router = useRouter();
  const { activate } = useLocalSearchParams();
  const { t } = useTranslation();
  const [disclaimerShown, setDisclaimerShown] = useState(false);
  const [verificationFailureShown, setVerificationFailureShown] = useState(false);
  const [unavailableShown, setUnavailableShown] = useState(false);
  const [activatedShown, setActivatedShown] = useState(false);
  const [cardLimitShown, setCardLimitShown] = useState(false);
  const [signal, setSignal] = useState(0);

  const { data: cardDetailsOpen } = useQuery<boolean>({ queryKey: ["card-details-open"] });
  const { data: localCurrencyTipDismissed } = useQuery<boolean>({ queryKey: ["settings", "local-currency-tip"] });

  const { data: credential } = useQuery<Credential>({ queryKey: ["credential"] });
  const { data: purchases, isPending: purchasesPending } = useQuery<CardActivity[]>({
    queryKey: ["activity", "card"],
  });

  const {
    data: cardDetails,
    error: cardError,
    refetch: refetchCard,
    isFetching: isFetchingCard,
    isPending: isCardPending,
  } = useQuery<CardDetailsData>({ queryKey: ["card", "details"], retry: false, gcTime: 0, staleTime: 0 });

  const { increase, limit, spent, period, processing } = useCardLimit(cardDetails, !!cardDetails);

  const { address } = useAccount();
  const {
    data: bytecode,
    isSuccess: isBytecodeFetched,
    refetch: refetchBytecode,
  } = useBytecode({
    address,
    chainId: chain.id,
    query: { enabled: !!address },
  });
  const { approved: isKYCApproved, review: isKYCInReview, isFetched: isKYCFetched } = useKYC();
  const { refetch: refetchPlugin } = useExaPlugin(chain.id);

  const { card: step, approved: companyApproved, locked, profile, requirement } = useBusiness();
  const application = locked ? profile : step;

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const traceRef = useRef<Span>(undefined);
  useEffect(
    () => () => {
      if (traceRef.current?.isRecording()) traceRef.current.setStatus({ code: 2, message: "cancelled" }).end();
    },
    [],
  );
  const refresh = () => {
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["activity", "card"], exact: true }),
      queryClient.invalidateQueries({ queryKey: ["kyc", "cardLimit"], exact: true }),
      queryClient.invalidateQueries({ queryKey: ["kyc", "status"], exact: true }),
      business ? queryClient.invalidateQueries({ queryKey: ["kyc", "panda-business"], exact: true }) : undefined,
      address ? refetchBytecode() : undefined,
      address && credential ? refetchPlugin() : undefined,
      refreshNetworks(),
    ]).catch(reportError);
    return refetchCard();
  };
  useTabPress("card", () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    refresh().catch(reportError);
  });

  useFocusEffect(useCallback(() => hideDetails, []));

  const { debts } = useDebts();
  const { isProcessing } = usePendingOperations();
  const { onScroll, scrolled } = useScrolled();
  const beginKYC = useBeginKYC();

  const {
    mutateAsync: revealCard,
    isPending: isRevealing,
    error: revealError,
  } = useMutation({
    mutationKey: ["card", "reveal"],
    mutationFn: async function handleReveal() {
      if (queryClient.isMutating({ mutationKey: ["card", "create"] })) return;
      if (isOffboarded(cardError)) {
        setUnavailableShown(true);
        return;
      }
      if (traceRef.current?.isRecording()) traceRef.current.setStatus({ code: 2, message: "cancelled" }).end();
      const root = cardDetails ? undefined : startNewTrace(() => startInactiveSpan({ name: "card", op: "card" }));
      traceRef.current = root;
      if (business && !cardDetails) {
        const { data, error, isSuccess } = await startSpan(
          { name: "card.details", op: "card.details", parentSpan: root },
          () => refetchCard(),
        );
        root
          ?.setAttribute("card.exit", isOffboarded(error) ? "offboarded" : data ? "existing" : "business")
          .setStatus(data ? { code: 1 } : { code: 2, message: isSuccess ? "failed_precondition" : "internal_error" })
          .end();
        if (isOffboarded(error)) setUnavailableShown(true);
        else if (data) queryClient.setQueryData(["card-details-open"], true);
        else if (isSuccess) router.navigate("/business");
        else errorToast(error, t("We couldn't show the card details. Please try again."));
        return;
      }
      if (!cardDetails) {
        const {
          data: code,
          isSuccess,
          error,
        } = await startSpan({ name: "card.account", op: "card.account", parentSpan: root }, () => refetchBytecode());
        if (!code) {
          root
            ?.setAttribute("card.exit", "no account")
            .setStatus({ code: 2, message: isSuccess ? "failed_precondition" : "internal_error" })
            .end();
          if (isSuccess) {
            router.navigate("/identity");
          } else {
            errorToast(error, t("We couldn't show the card details. Please try again."));
          }
          return;
        }
      }
      try {
        const fetchSecrets = () =>
          queryClient.query<CardSecrets>({
            queryKey: ["card", "secrets", cardDetails?.cardId],
            staleTime: 0,
            retry: false,
          });
        const data = await (root
          ? startSpan({ name: "card.secrets", op: "card.secrets", parentSpan: root }, fetchSecrets)
          : fetchSecrets());
        if (data) {
          root?.setAttribute("card.exit", "existing").setStatus({ code: 1 }).end();
          queryClient.setQueryData(["card-details-open"], true);
          return;
        }
      } catch (error) {
        if (error instanceof CancelledError) {
          root?.setStatus({ code: 2, message: "cancelled" }).end();
          return;
        }
        if (isOffboarded(error)) {
          root?.setAttribute("card.exit", "offboarded").setStatus({ code: 2, message: "failed_precondition" }).end();
          setUnavailableShown(true);
          return;
        }
        if (!(error instanceof APIError) || (error.text !== "not started" && error.text !== "no kyc")) {
          root?.setStatus({ code: 2, message: "internal_error" }).end();
          withActiveSpan(root ?? null, () => reportError(error));
          errorToast(error, t("We couldn't show the card details. Please try again."));
          return;
        }
      }
      const status = await startSpan({ name: "kyc.status", op: "kyc.status", parentSpan: root }, () =>
        queryClient.query<KYCStatus>({ queryKey: ["kyc", "status"], staleTime: 0 }),
      ).catch((error: unknown) => {
        root?.setStatus({ code: 2, message: "internal_error" }).end();
        withActiveSpan(root ?? null, () => reportError(error));
        errorToast(error, t("We couldn't open the verification. Please try again."));
      });
      if (!status) return;
      const code = "code" in status ? status.code : undefined;
      root?.setAttribute("kyc.code", code);
      if (code === "ok" || code === "legacy kyc") {
        setDisclaimerShown(true);
        return;
      }
      if (code !== "not started" && code !== "no kyc") {
        root?.setAttribute("card.exit", "kyc").setStatus({ code: 2, message: "failed_precondition" }).end();
        if (code === "bad kyc") setVerificationFailureShown(true);
        else router.navigate("/identity");
        return;
      }
      beginKYC.mutate(root, {
        onSuccess(result) {
          if (result.status === "cancel") {
            root?.setAttribute("card.exit", "kyc").setStatus({ code: 2, message: "cancelled" }).end();
            return;
          }
          const after = "code" in result.kyc ? result.kyc.code : undefined;
          root?.setAttribute("kyc.code", after);
          if (result.status === "blocked") {
            root?.setAttribute("card.exit", "kyc").setStatus({ code: 2, message: "failed_precondition" }).end();
            if (after === "bad kyc") setVerificationFailureShown(true);
            else router.navigate("/identity");
            return;
          }
          if (after === "ok" || after === "legacy kyc") setDisclaimerShown(true);
        },
        onError(error) {
          root?.setStatus({ code: 2, message: "internal_error" }).end();
          errorToast(error, t("We couldn't open the verification. Please try again."));
          withActiveSpan(root ?? null, () => reportError(error));
        },
      });
    },
  });

  const isRevealBusy = () =>
    isRevealing ||
    queryClient.isMutating({ mutationKey: ["card", "reveal"] }) ||
    beginKYC.isPending ||
    queryClient.getQueryData(["card-details-open"]);

  useEffect(() => {
    if (activate !== "true" || isCardPending) return;
    router.setParams({ activate: undefined });
    revealCard().catch(reportError);
  }, [activate, isCardPending, revealCard, router]);

  const {
    mutate: changeCardStatus,
    isPending: isSettingCardStatus,
    variables: optimisticCardStatus,
  } = useMutation({
    mutationKey: ["card", "status"],
    mutationFn: setCardStatus,
    onError: (error, status) => {
      reportError(error);
      errorToast(
        error,
        error instanceof APIError && error.code < 500
          ? status === "FROZEN"
            ? t("We couldn't freeze the card. It's still active.")
            : t("We couldn't unfreeze the card. It's still frozen.")
          : t("We couldn't confirm the change. Check if the card is frozen."),
      );
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ["card", "details"] });
    },
  });

  const {
    mutate: generateCard,
    isPending: isGeneratingCard,
    failureCount: generateCardFailures,
    submittedAt: generateSubmittedAt,
  } = useMutation({
    mutationKey: ["card", "create"],
    retry: (_, error) =>
      error instanceof APIError &&
      error.code !== 409 &&
      error.code !== 504 &&
      error.text !== "already created" &&
      !isOffboarded(error),
    retryDelay: (failureCount, error) => (error instanceof APIError ? failureCount * 5000 : 1000),
    mutationFn: async () => {
      if (!credential) return;
      await startSpan({ name: "card.create", op: "card.create", parentSpan: traceRef.current }, () => createCard());
    },
    onSuccess: async () => {
      if (desktop) setActivatedShown(true);
      else toast.success(t("Card activated!"));
      queryClient.setQueryData<boolean>(["settings", "card-support-contacted"], false);
      const { data: card } = await startSpan(
        { name: "card.details", op: "card.details", parentSpan: traceRef.current },
        () => refetchCard(),
      );
      traceRef.current?.setAttribute("card.exit", "created").setStatus({ code: 1 }).end();
      if (card && !desktop) queryClient.setQueryData(["card-details-open"], true);
    },
    onError: async (error: Error) => {
      if (!(error instanceof APIError)) {
        traceRef.current?.setStatus({ code: 2, message: "internal_error" }).end();
        withActiveSpan(traceRef.current ?? null, () => reportError(error));
        errorToast(error, t("We couldn't activate the card. Please try again."));
        return;
      }
      traceRef.current?.setAttribute("card.reason", error.text);
      if (error.text === "already created") {
        traceRef.current?.setAttribute("card.exit", "existing").setStatus({ code: 1 }).end();
        queryClient.setQueryData<boolean>(["settings", "card-support-contacted"], false);
        await queryClient.refetchQueries({ queryKey: ["card", "details"] });
        await queryClient.setQueryData(["card-details-open"], true);
        return;
      }
      if (isOffboarded(error)) {
        traceRef.current
          ?.setAttribute("card.exit", "offboarded")
          .setStatus({ code: 2, message: "failed_precondition" })
          .end();
        setUnavailableShown(true);
        return;
      }
      if (error.text === "card limit reached") {
        traceRef.current
          ?.setAttribute("card.exit", "card limit")
          .setStatus({ code: 2, message: "resource_exhausted" })
          .end();
        setCardLimitShown(true);
        return;
      }
      traceRef.current?.setStatus({ code: 2, message: "internal_error" }).end();
      withActiveSpan(traceRef.current ?? null, () => reportError(error));
      errorToast(error, t("We couldn't activate the card. Please try again."));
    },
  });

  const offboarded = unavailableShown || isOffboarded(cardError);
  const unfunded =
    isBytecodeFetched && !bytecode
      ? {
          title: t("Add money to get your card"),
          description: t("It's virtual and has no cost."),
          action: t("Deposit"),
          href: "/add-funds" as const,
        }
      : undefined;
  const pendingCard = offboarded
    ? {
        title: t("Your Exa Card is unavailable"),
        description: t("You can't make purchases for now. Support can tell you what happened."),
      }
    : business
      ? cardDetails || application === undefined
        ? undefined
        : application === "completed"
          ? {
              title: t("We're issuing your card"),
              description: t("It appears here as soon as it's ready."),
            }
          : application === "review"
            ? companyApproved
              ? {
                  title: t("We're reviewing the card user"),
                  description: t("The card is issued once they're approved. We'll let you know."),
                }
              : {
                  title: t("We're reviewing your business"),
                  description: t("It takes 3 to 5 business days. We'll let you know."),
                }
            : application === "pending"
              ? {
                  title:
                    requirement === "terms"
                      ? t("Accept the terms to get the card")
                      : requirement === "representative"
                        ? t("Add the person who will use the card")
                        : t("Get the company card"),
                  description: t("To pay for ads, software and vendors."),
                  action:
                    requirement === "terms"
                      ? t("Accept the card terms")
                      : requirement === "representative"
                        ? t("Add card user")
                        : t("Request the card"),
                  href: "/business" as const,
                }
              : application === "action"
                ? {
                    title: t("We need more information"),
                    description: t("Fix it to continue with your card."),
                    action: t("See what to fix"),
                    href: "/business" as const,
                  }
                : {
                    title: t("The card isn't available"),
                    description:
                      application === "failed"
                        ? t("It wasn't approved. Contact support to continue.")
                        : t("Not available for your business yet. Contact support to continue."),
                    action: t("See details"),
                    href: "/business" as const,
                  }
      : isKYCFetched
        ? isKYCInReview
          ? {
              title: t("We're reviewing your identity"),
              description: t("It usually takes a few minutes. We'll let you know when your card is ready."),
            }
          : isKYCApproved
            ? unfunded
            : {
                title: t("Verify your identity to get your card"),
                description: t("It's virtual and has no cost."),
                action: t("Verify identity"),
                href: "/identity" as const,
              }
        : undefined;
  const displayStatus = isSettingCardStatus ? optimisticCardStatus : cardDetails?.status;
  const eye = !!cardDetails && <SensitiveButton />;
  const proceed = offboarded ? (
    <Button
      onPress={() => {
        newMessage(t("Hi! My Exa Card is unavailable. Could you tell me more?")).catch(reportError);
      }}
    >
      <Button.Label>{t("Talk to support")}</Button.Label>
    </Button>
  ) : (
    (!pendingCard || pendingCard.action) && (
      <Button
        loading={isRevealing || isGeneratingCard}
        onPress={() => {
          if (pendingCard?.href) {
            router.navigate(pendingCard.href);
            return;
          }
          if (isRevealBusy()) return;
          revealCard().catch(reportError);
        }}
      >
        <Button.Label>{pendingCard?.action ?? t("Activate card")}</Button.Label>
      </Button>
    )
  );
  const panel = (
    <View className="gap-4 px-5">
      <PluginUpgrade />
      <View className="items-center web:desktop:max-split:max-w-100">
        <ExaCard
          disabled={!!pendingCard}
          revealing={isRevealing || isGeneratingCard || beginKYC.isPending}
          frozen={displayStatus === "FROZEN"}
          onPress={() => {
            if (isRevealBusy()) return;
            if (isGeneratingCard) {
              refetchCard()
                .then(({ data, error }) => {
                  if (error) reportError(error);
                  else if (data) queryClient.setQueryData(["card-details-open"], true);
                  else setSignal((previous) => previous + 1);
                })
                .catch(reportError);
              return;
            }
            revealCard().catch(reportError);
          }}
        >
          {!!cardDetailsOpen && !!cardDetails && (
            <CardDetails
              onClose={hideDetails}
              onOffboarded={() => {
                hideDetails();
                setUnavailableShown(true);
              }}
            />
          )}
        </ExaCard>
      </View>
      {revealError && (
        <Text role="alert" footnote className="text-center text-danger">
          {revealError.message}
        </Text>
      )}
      {!cardDetails && !isCardPending && (
        <View className="gap-4 pt-1">
          {pendingCard && (
            <View className="items-center gap-2">
              <Text headline emphasized className="max-w-60 text-center">
                {pendingCard.title}
              </Text>
              <Text footnote className="text-center text-muted">
                {pendingCard.description}
              </Text>
            </View>
          )}
          {proceed}
        </View>
      )}
      {cardDetails && (displayStatus === "FROZEN" || cardDetailsOpen) && (
        <Text footnote className="-my-1 text-muted">
          {displayStatus === "FROZEN"
            ? t("It's frozen. Purchases are declined until you unfreeze it.")
            : t("Add these details to Apple Pay or Google Pay to pay with your phone.")}
        </Text>
      )}
      {cardDetails && (
        <View className="flex-row gap-2.5">
          <Action
            neutral
            icon={cardDetailsOpen ? EyeOff : CreditCard}
            label={cardDetailsOpen ? t("Hide details") : t("View details")}
            busy={isRevealing || isGeneratingCard}
            onPress={() => {
              selectionAsync().catch(reportError);
              if (cardDetailsOpen) {
                hideDetails();
                return;
              }
              if (isRevealBusy()) return;
              revealCard().catch(reportError);
            }}
          />
          <Action
            neutral
            icon={Snowflake}
            label={displayStatus === "FROZEN" ? t("Unfreeze") : t("Freeze")}
            role="switch"
            aria-checked={displayStatus === "FROZEN"}
            aria-label={t("Freeze card")}
            onPress={() => {
              if (isFetchingCard || queryClient.isMutating({ mutationKey: ["card", "status"] })) return;
              selectionAsync().catch(reportError);
              if (cardDetails.status !== "FROZEN") hideDetails();
              changeCardStatus(cardDetails.status === "FROZEN" ? "ACTIVE" : "FROZEN");
            }}
          />
          <Action
            neutral
            icon={Hash}
            label={t("View PIN")}
            aria-label={t("View PIN number")}
            onPress={() => {
              selectionAsync().catch(reportError);
              if (isOffboarded(cardError)) setUnavailableShown(true);
              else setDisplayPIN(true);
            }}
          />
        </View>
      )}
    </View>
  );
  const spending = (!!limit || isCardPending) && (
    <SpendingLimit
      title={period.limit}
      limit={limit}
      spent={spent}
      onPress={() => {
        router.navigate("/card-limits");
      }}
    />
  );
  const tip = cardDetails && !localCurrencyTipDismissed && (
    <View className="px-5">
      <InfoAlert
        title={t("When a terminal asks, always pay in local currency. Paying in dollars can cost up to 18% more.")}
        onDismiss={() => {
          queryClient.setQueryData(["settings", "local-currency-tip"], true);
        }}
      />
    </View>
  );
  const latest = (!!cardDetails || !!purchases?.length) && (
    <LatestActivity
      columns={desktop ? "purchases" : undefined}
      activity={purchases}
      loading={purchasesPending}
      title={t("Purchases")}
      emptyComponent={
        <Text subHeadline className="px-5 text-muted">
          {t("Your transactions will show up here once you start using your card.")}
        </Text>
      }
    />
  );
  const footer = (
    <Legal
      links={[
        {
          label: "Exactly Protocol",
          onPress: () => {
            openBrowser("https://exact.ly/").catch(reportError);
          },
        },
      ]}
    >
      <Trans
        i18nKey="The Exa Card is issued by Third National pursuant to a license from Visa. Any credit issued by <protocol>Exactly Protocol</protocol> subject to its separate terms and conditions. Third National is not a party to any agreement with <protocol>Exactly Protocol</protocol> and is not responsible for any funding or credit arrangement between user and <protocol>Exactly Protocol</protocol>."
        components={{ protocol: <Text caption2 className="text-muted" /> }}
      />
    </Legal>
  );
  const legal = (
    <Text caption className="px-5 text-muted">
      <Trans
        i18nKey="The Exa Card is issued by Third National pursuant to a license from Visa. Any credit issued by <protocol>Exactly Protocol</protocol> subject to its separate terms and conditions. Third National is not a party to any agreement with <protocol>Exactly Protocol</protocol> and is not responsible for any funding or credit arrangement between user and <protocol>Exactly Protocol</protocol>."
        components={{
          protocol: (
            <Text
              role="link"
              className="text-subtle underline"
              caption
              onPress={() => {
                openBrowser("https://exact.ly/").catch(reportError);
              }}
            />
          ),
        }}
      />
    </Text>
  );
  const dialogs = (
    <>
      <CardPIN
        open={displayPIN}
        onClose={() => {
          setDisplayPIN(false);
        }}
        onOffboarded={() => {
          setDisplayPIN(false);
          setUnavailableShown(true);
        }}
      />
      <CardActivation
        open={disclaimerShown}
        onAccept={() => {
          setDisclaimerShown(false);
          if (queryClient.isMutating({ mutationKey: ["card", "create"] })) return;
          generateCard();
        }}
        onClose={() => {
          if (!queryClient.isMutating({ mutationKey: ["card", "create"] })) {
            traceRef.current
              ?.setAttribute("card.exit", "disclaimer")
              .setStatus({ code: 2, message: "cancelled" })
              .end();
          }
          setDisclaimerShown(false);
        }}
      />
      <Support
        open={verificationFailureShown}
        title={t("We couldn’t verify your identity")}
        message={t("My identity verification failed. Can you help me?")}
        onClose={() => {
          setVerificationFailureShown(false);
        }}
      >
        {t("This may be due to missing or incorrect information. Please contact support to resolve it.")}
      </Support>
      <Support
        open={cardLimitShown}
        title={t("You reached the maximum number of cards")}
        message={t(
          "Hi! I can’t activate my Exa Card because I’ve reached the maximum number of cards. Could you help me?",
        )}
        onClose={() => {
          setCardLimitShown(false);
        }}
      >
        {t("Support can tell you how to get another one.")}
      </Support>
      <InfoSheet
        open={activatedShown}
        title={t("Your card is active")}
        onClose={() => {
          setActivatedShown(false);
        }}
      >
        <View className="mt-2 w-60 self-center" pointerEvents="none">
          <ExaCard className="aspect-[1.586] rounded-control" frozen={false} revealing={false} />
        </View>
        <Text footnote className="text-center text-muted">
          {t("You can already buy online. To pay with your phone, add it from the Exa app on your phone.")}
        </Text>
        <Button
          onPress={() => {
            setActivatedShown(false);
          }}
        >
          <Button.Label>{t("Done")}</Button.Label>
        </Button>
      </InfoSheet>
      <TimeoutSheet
        failureCount={generateCardFailures}
        signal={signal}
        pending={isGeneratingCard}
        submittedAt={generateSubmittedAt}
      />
    </>
  );
  if (desktop) {
    return (
      <Page ref={scrollRef} title={t("Card")} trailing={eye} footer={footer}>
        {!cardDetails && !isCardPending && (pendingCard || isKYCApproved) ? (
          <View className="gap-9">
            <Lead
              title={pendingCard?.title ?? t("Activate your card")}
              description={pendingCard?.description ?? t("It's virtual and has no cost.")}
              aside={
                <View className="w-80 shrink-0 web:wide:w-100" pointerEvents="none">
                  <ExaCard className="aspect-[1.586]" frozen={false} revealing={false} />
                </View>
              }
            >
              {proceed}
            </Lead>
            {latest}
          </View>
        ) : (
          <Split
            asideFirst
            layout="flow"
            aside={
              <View className="gap-6">
                {panel}
                {(!!limit || isCardPending) && (
                  <CardLimits
                    limit={limit}
                    period={period.title}
                    processing={processing}
                    spent={spent}
                    onIncrease={increase}
                  />
                )}
              </View>
            }
          >
            <View className="gap-9">
              {!!cardDetails && <NextPurchasesRow />}
              {latest}
            </View>
          </Split>
        )}
        {dialogs}
      </Page>
    );
  }
  return (
    <SafeView className="size-full pb-0 bg-background">
      <View className="size-full bg-background">
        <TitleBar title={t("Card")} scrolled={scrolled}>
          {eye}
        </TitleBar>
        <ScrollView
          ref={scrollRef}
          scrollEventThrottle={32}
          onScroll={onScroll}
          contentContainerStyle={{ paddingBottom: use(TabBarContext) }}
          contentContainerClassName="gap-7"
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl onRefresh={refresh} reloads />}
        >
          <LargeTitle>{t("Card")}</LargeTitle>
          <View className="-mt-7">{panel}</View>
          {!!cardDetails && <NextPurchasesRow />}
          {!!cardDetails && (
            <Section
              title={t("Installments")}
              action={t("View statement")}
              onPress={() => {
                router.navigate("/pay-mode");
              }}
            >
              {debts.slice(0, 3).map((debt) => (
                <InstallmentRow
                  key={`${debt.chainId}:${debt.maturity}`}
                  debt={debt}
                  processing={isProcessing(debt.maturity, debt.chainId)}
                  onPress={() => {
                    router.navigate({
                      pathname: "/pay-mode",
                      params: { maturity: String(debt.maturity), chainId: String(debt.chainId) },
                    });
                  }}
                />
              ))}
              <Text footnote className="px-5 pt-1 text-muted">
                {debts.length > 0
                  ? t("You pay them yourself before each date. There's no automatic debit.")
                  : t("You have nothing to pay")}
              </Text>
            </Section>
          )}
          {spending}
          {tip}
          {latest}
          {legal}
        </ScrollView>
        {dialogs}
      </View>
    </SafeView>
  );
}

function hideDetails() {
  queryClient.setQueryData(["card-details-open"], false);
}
