import React, { use, useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { LinearTransition } from "react-native-reanimated";

import { useFocusEffect, useIsFocused, useRouter } from "expo-router";

import { TimeToFullDisplay } from "@sentry/react-native";
import { useQuery } from "@tanstack/react-query";
import { useBytecode } from "wagmi";

import chain, { alchemyChains } from "@exactly/common/generated/chain";
import { PLATINUM_PRODUCT_ID } from "@exactly/common/panda";
import { healthFactor, WAD } from "@exactly/lib";

import ArrivalSheet from "./arrival-sheet";
import Balance from "./balance";
import DepositsAlert from "./deposits-alert";
import GettingStarted from "./getting-started";
import HomeActions from "./home-actions";
import HomeDisclaimer from "./home-disclaimer";
import LocalCurrencySheet from "./local-currency-sheet";
import Money from "./money";
import PromoSheet from "./promo-sheet";
import VisaSignatureBanner from "./visa-signature-banner";
import VisaSignatureModal from "./visa-signature-sheet";
import { ClockArrowUp } from "../../generated/icons/clock-arrow-up";
import { CreditCard } from "../../generated/icons/credit-card";
import { RefreshCw } from "../../generated/icons/refresh-cw";
import { WifiOff } from "../../generated/icons/wifi-off";
import { isUnsupported, revalidateUnsupported } from "../../utils/deployed-options";
import { balancesOptions } from "../../utils/lifi";
import { refreshNetworks } from "../../utils/network-options";
import { isPromoActive, PROMO } from "../../utils/promo";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { check } from "../../utils/update";
import useAccount from "../../utils/use-account";
import useActivity from "../../utils/use-activity";
import useBusiness from "../../utils/use-business";
import useCardLimit from "../../utils/use-card-limit";
import useDebts from "../../utils/use-debts";
import useDeployments from "../../utils/use-deployments";
import useDeposits from "../../utils/use-deposits";
import useDesktop from "../../utils/use-desktop";
import useIsBusiness from "../../utils/use-is-business";
import useKYC from "../../utils/use-kyc";
import useMarkets from "../../utils/use-markets";
import useOnline from "../../utils/use-online";
import usePendingOperations from "../../utils/use-pending-operations";
import usePortfolio from "../../utils/use-portfolio";
import useTabPress from "../../utils/use-tab-press";
import Steps from "../business/steps";
import CardPreview from "../card/card-preview";
import TabBarContext from "../context/tab-bar-context";
import Page from "../desktop/page";
import Split from "../desktop/split";
import PaymentSheet from "../pay/payment-sheet";
import AnimatedView from "../shared/animated-view";
import InfoAlert from "../shared/info-alert";
import InstallmentRow from "../shared/installment-row";
import LatestActivity from "../shared/latest-activity";
import LiquidationAlert from "../shared/liquidation-alert";
import NextPurchasesRow from "../shared/next-purchases-row";
import PendingNotice from "../shared/pending-notice";
import PluginUpgrade from "../shared/plugin-upgrade";
import ProfileHeader from "../shared/profile-header";
import RefreshControl from "../shared/refresh-control";
import SafeView from "../shared/safe-view";
import Section from "../shared/section";

import type { CardDetails } from "../../utils/server";

const HEALTH_FACTOR_THRESHOLD = (WAD * 11n) / 10n;

export default function Home() {
  const business = useIsBusiness();
  const desktop = useDesktop();
  const router = useRouter();
  const { t } = useTranslation();
  const [visaSignatureModalOpen, setVisaSignatureModalOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      check().catch(reportError);
    }, []),
  );

  const { address: account } = useAccount();
  const { data: bytecode, refetch: refetchBytecode } = useBytecode({
    address: account,
    chainId: chain.id,
    query: { enabled: !!account },
  });
  const deposits = useDeposits();
  const { averageRate, allAssets, totalBalanceUSD, isPending } = usePortfolio({ deposits: deposits.data });
  const remoteChains = useMemo(
    () => [
      ...new Set(
        allAssets.flatMap(({ type, chainId }) =>
          type === "external" && chainId !== chain.id && alchemyChains.get(chainId)?.smartAccount ? [chainId] : [],
        ),
      ),
    ],
    [allAssets],
  );
  const { deployedChains, pendingChains, deployableChains } = useDeployments(account, remoteChains);
  const funded = allAssets.some(
    ({ type, chainId, usdValue }) =>
      (type === "protocol" || usdValue > 0) &&
      (type === "protocol" ||
        deployableChains.has(chainId) ||
        (!pendingChains.has(chainId) && !isUnsupported(chainId, deployedChains))),
  );

  const { data: activity, isPending: activityPending } = useActivity();
  const {
    isProcessing,
    pending: pendingOperations,
    proposals: { refetch: refetchPendingProposals },
    settled: settledOperations,
  } = usePendingOperations();
  const { markets } = useMarkets();
  const online = useOnline();
  const {
    approved: isKYCApproved,
    status: kycStatus,
    unknown: isKYCUnknown,
    isFetched: isKYCFetched,
    isFetching: isKYCFetching,
    refetch: refetchKYC,
  } = useKYC();
  const { data: card } = useQuery<CardDetails>({
    queryKey: ["card", "details"],
    enabled: !!account && !!bytecode,
  });
  const { current, refresh: refreshBusiness } = useBusiness();
  useFocusEffect(refreshBusiness);
  const {
    usage,
    pending: cardLimitPending,
    processing: cardLimitProcessing,
    period: cardLimitPeriod,
  } = useCardLimit(card);
  const [abroad] =
    activity?.flatMap((item) =>
      item.type === "panda" && item.markup && item.usdAmount > 0 && item.status !== "declined" && item.merchant.country
        ? [item.merchant.country]
        : [],
    ) ?? [];
  function openBusiness() {
    router.navigate("/business");
  }
  const setup = business && !!current && current.step !== "unavailable" && (
    <Section title={t("Set up your business account")}>
      <Steps onPress={({ step }) => (step === "completed" ? undefined : openBusiness)} />
    </Section>
  );
  const onboarding = !business && isKYCFetched && !isKYCUnknown && (!isKYCApproved || !bytecode || card === null);
  const fresh = onboarding && !bytecode && activity?.length === 0;

  const due = useDebts().debts.find(({ chainId, maturity }) => !isProcessing(maturity, chainId));

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const refresh = () => {
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["activity"], exact: true }),
      queryClient.invalidateQueries({ queryKey: ["card", "details"], exact: true }),
      queryClient.invalidateQueries({ queryKey: ["kyc", "cardLimit"], exact: true }),
      queryClient.invalidateQueries({ queryKey: ["kyc", "status"], exact: true }),
      queryClient.invalidateQueries({ queryKey: ["ramp", "providers"] }),
      queryClient.invalidateQueries({ queryKey: balancesOptions(account).queryKey }),
      business ? queryClient.invalidateQueries({ queryKey: ["kyc", "panda-business"], exact: true }) : undefined,
      revalidateUnsupported(),
      account ? refetchBytecode() : undefined,
      account && bytecode ? refetchPendingProposals() : undefined,
    ]).catch(reportError);
    return refreshNetworks();
  };
  useTabPress("index", () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    refresh().catch(reportError);
  });

  const openDebt = () => {
    if (due) router.setParams({ maturity: String(due.maturity), chainId: String(due.chainId) });
  };
  const notice = (
    <View className="gap-2 px-5 pb-2 empty:hidden">
      {online ? (
        due?.overdue ? (
          <InfoAlert
            variant="error"
            icon={ClockArrowUp}
            title={t("You have an overdue payment. Pay now to avoid additional interest.")}
            actionText={t("Pay now")}
            onPress={openDebt}
          />
        ) : markets && healthFactor(markets) < HEALTH_FACTOR_THRESHOLD ? (
          <LiquidationAlert />
        ) : deposits.failed.length > 0 ? (
          <DepositsAlert failed={deposits.failed} />
        ) : isKYCUnknown ? (
          <InfoAlert
            icon={RefreshCw}
            title={t("Couldn't load your verification status.")}
            actionText={t("Try again")}
            loading={isKYCFetching}
            onPress={() => {
              refetchKYC().catch(reportError);
            }}
          />
        ) : usage >= 0.9 && !cardLimitPending && !cardLimitProcessing ? (
          <InfoAlert
            icon={CreditCard}
            title={cardLimitPeriod.warning}
            onPress={() => {
              router.navigate("/card-limits");
            }}
          />
        ) : pendingOperations + settledOperations > 0 ? (
          <PendingNotice />
        ) : (
          <PluginUpgrade />
        )
      ) : (
        <InfoAlert icon={WifiOff} title={t("You're offline. You see the last saved data.")} />
      )}
    </View>
  );
  const sheets = (
    <>
      <PaymentSheet />
      <Announcements
        abroad={abroad}
        promoted={!!card && card.status !== "FROZEN"}
        onPromoPress={() => {
          router.navigate("/next-purchases");
        }}
      />
      <VisaSignatureModal
        open={visaSignatureModalOpen}
        onClose={() => {
          setVisaSignatureModalOpen(false);
        }}
      />
    </>
  );
  const upgrade = card?.productId === PLATINUM_PRODUCT_ID && (
    <View className="px-5">
      <VisaSignatureBanner
        onPress={() => {
          setVisaSignatureModalOpen(true);
        }}
      />
    </View>
  );
  if (desktop) {
    return (
      <Page ref={scrollRef} footer={<HomeDisclaimer desktop />}>
        {notice}
        <View className="mb-8 flex-row flex-wrap items-start justify-between gap-y-5">
          <Balance averageRate={averageRate} pending={isPending || deposits.isPending} total={totalBalanceUSD} />
          <View className="pt-4">
            <HomeActions deployed={!!bytecode} funded={funded} />
          </View>
        </View>
        <Split
          aside={
            <>
              <View className="px-5">
                <CardPreview
                  frozen={!card || card.status === "FROZEN"}
                  onPress={() => {
                    router.navigate("/card");
                  }}
                />
              </View>
              <View className="mt-3 empty:hidden">
                {card && <NextPurchasesRow />}
                {due && <InstallmentRow named debt={due} onPress={openDebt} />}
              </View>
              {upgrade && <View className="mt-6">{upgrade}</View>}
              <View className="mt-9">
                <Money assets={allAssets} pending={isPending && !fresh} />
              </View>
            </>
          }
        >
          <View className="gap-9">
            {setup}
            {onboarding && <GettingStarted funded={!!bytecode || funded} kyc={kycStatus} />}
            {((!onboarding && !setup) || !!activity?.length) && (
              <LatestActivity columns="home" activity={activity} loading={activityPending} />
            )}
          </View>
        </Split>
        {sheets}
        <TimeToFullDisplay ready={!!markets && !!activity} />
      </Page>
    );
  }
  return (
    <SafeView className="size-full pb-0 bg-background">
      <View className="size-full bg-background">
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ paddingBottom: use(TabBarContext) }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl onRefresh={refresh} reloads />}
        >
          <ProfileHeader />
          {notice}
          <View className="gap-8 pb-8">
            <AnimatedView layout={LinearTransition} className="gap-1.5">
              <Balance averageRate={averageRate} pending={isPending || deposits.isPending} total={totalBalanceUSD} />
              <HomeActions deployed={!!bytecode} funded={funded} />
            </AnimatedView>
            {setup}
            {onboarding && <GettingStarted funded={!!bytecode || funded} kyc={kycStatus} />}
            {(!!card || !!due) && (
              <View>
                {card && <NextPurchasesRow />}
                {due && <InstallmentRow named debt={due} onPress={openDebt} />}
              </View>
            )}
            {upgrade}
            <Money assets={allAssets} pending={isPending && !fresh} />
            {((!onboarding && !setup) || !!activity?.length) && (
              <LatestActivity activity={activity} loading={activityPending} />
            )}
            <View className="px-5">
              <HomeDisclaimer />
            </View>
          </View>
          {sheets}
        </ScrollView>
        <TimeToFullDisplay ready={!!markets && !!activity} />
      </View>
    </SafeView>
  );
}

function Announcements({
  abroad,
  promoted,
  onPromoPress,
}: {
  abroad?: string;
  onPromoPress: () => void;
  promoted: boolean;
}) {
  const focused = useIsFocused();
  const { data: promoSeen } = useQuery<boolean>({ queryKey: ["settings", "promo-seen", PROMO.id] });
  const promoSheetOpen = isPromoActive() && !promoSeen && promoted && focused;
  const { data: localCurrencySeen } = useQuery<boolean>({
    queryKey: ["settings", "local-currency", abroad],
    enabled: !!abroad,
  });
  const localCurrencyOpen = !!abroad && localCurrencySeen === false && focused && !promoSheetOpen;
  return (
    <>
      <LocalCurrencySheet
        open={localCurrencyOpen}
        onClose={() => queryClient.setQueryData(["settings", "local-currency", abroad], true)}
      />
      <PromoSheet
        open={promoSheetOpen}
        onClose={() => queryClient.setQueryData(["settings", "promo-seen", PROMO.id], true)}
        onActionPress={onPromoPress}
      />
      <ArrivalSheet focused={focused && !promoSheetOpen && !localCurrencyOpen} />
    </>
  );
}
