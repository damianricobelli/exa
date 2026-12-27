import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View, type ViewProps } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { formatDistanceStrict, isAfter } from "date-fns";
import { digits, pipe, safeParse, string } from "valibot";

import chain from "@exactly/common/generated/chain";
import { WAD } from "@exactly/lib";

import Breakdown from "./Breakdown";
import StatementActions from "./StatementActions";
import { Coins } from "../../generated/icons/Coins";
import { ExternalLink } from "../../generated/icons/ExternalLink";
import { Info } from "../../generated/icons/Info";
import { RefreshCw } from "../../generated/icons/RefreshCw";
import { date } from "../../i18n";
import { presentArticle } from "../../utils/intercom";
import { network } from "../../utils/networkOptions";
import reportError from "../../utils/reportError";
import useAsset from "../../utils/useAsset";
import useNetwork from "../../utils/useNetwork";
import useRolloverCheck from "../../utils/useRolloverCheck";
import Amount from "../shared/Amount";
import IconButton from "../shared/IconButton";
import InfoSheet from "../shared/InfoSheet";
import ModalSheet from "../shared/ModalSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import cn from "../../utils/cn";

export default function PaymentSheet({
  onRolloverIntro,
}: {
  onRolloverIntro?: (payment: { chainId: number; maturity: string }) => void;
}) {
  const parameters = useLocalSearchParams();
  const router = useRouter();
  const maturity = Array.isArray(parameters.maturity) ? parameters.maturity[0] : parameters.maturity;
  const chainId = useNetwork();
  const [displayChain, setDisplayChain] = useState(chainId);
  const { checking: checkingRollover, check: checkRollover, cancel: cancelRollover } = useRolloverCheck(displayChain);
  const { market: USDCMarket, timestamp } = useAsset(network(displayChain).marketUSDC, displayChain);
  const [infoOpen, setInfoOpen] = useState(false);
  const [open, setOpen] = useState(() => !!maturity);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [displayMaturity, setDisplayMaturity] = useState(maturity);
  const { data: rolloverIntroShown } = useQuery<boolean>({ queryKey: ["settings", "rollover-intro-shown"] });
  const {
    t,
    i18n: { language },
  } = useTranslation();
  if (maturity) {
    if (maturity !== displayMaturity || chainId !== displayChain) {
      setDisplayMaturity(maturity);
      setDisplayChain(chainId);
      setBreakdownOpen(false);
      setInfoOpen(false);
    }
    if (!open) setOpen(true);
  }

  const borrow = useMemo<
    | undefined
    | {
        discount: number;
        dueDate: Date;
        dueStatus: string;
        isUpcoming: boolean;
        positionValue: bigint;
        previewValue: bigint;
      }
  >(() => {
    if (!USDCMarket) return;
    const { success, output: maturityValue } = safeParse(pipe(string(), digits()), displayMaturity);
    if (!success) return;
    const { fixedBorrowPositions, usdPrice, decimals } = USDCMarket;
    const position = fixedBorrowPositions.find((b) => b.maturity === BigInt(maturityValue));
    if (!position || position.previewValue === 0n || position.position.principal + position.position.fee === 0n) return;
    const previewValue = (position.previewValue * usdPrice) / 10n ** BigInt(decimals);
    const positionValue = ((position.position.principal + position.position.fee) * usdPrice) / 10n ** BigInt(decimals);
    const discount = Number(WAD - (previewValue * WAD) / positionValue) / 1e18;
    const dueDate = new Date(Number(displayMaturity) * 1000);
    const now = new Date(Number(timestamp) * 1000);
    const isUpcoming = isAfter(dueDate, now);
    const timeDistance = formatDistanceStrict(isUpcoming ? now : dueDate, isUpcoming ? dueDate : now, {
      locale: date(),
    });
    const dueStatus = isUpcoming
      ? t("Due in {{time}}", { time: timeDistance })
      : t("{{time}} past due", { time: timeDistance });
    return { discount, dueDate, dueStatus, isUpcoming, positionValue, previewValue };
  }, [displayMaturity, USDCMarket, timestamp, t]);

  const close = useCallback(() => {
    cancelRollover();
    setInfoOpen(false);
    setBreakdownOpen(false);
    setOpen(false);
    router.setParams({ ...parameters, maturity: undefined, chainId: undefined });
  }, [cancelRollover, parameters, router]);

  useEffect(() => cancelRollover, [cancelRollover, displayMaturity, displayChain]);

  const navigateToRepay = useCallback(() => {
    close();
    router.navigate({ pathname: "/pay", params: { maturity: displayMaturity, chainId: String(displayChain) } });
  }, [close, router, displayMaturity, displayChain]);

  const navigateToRollover = useCallback(() => {
    if (!rolloverIntroShown && onRolloverIntro && displayMaturity) {
      close();
      onRolloverIntro({ chainId: displayChain, maturity: displayMaturity });
      return;
    }
    checkRollover()
      .then((ok) => {
        if (!ok) return;
        close();
        router.navigate({
          pathname: "/roll-debt",
          params: { maturity: displayMaturity, chainId: String(displayChain) },
        });
      })
      .catch(reportError);
  }, [rolloverIntroShown, onRolloverIntro, displayMaturity, displayChain, close, router, checkRollover]);

  const renderContent = () => {
    if (!displayMaturity || !USDCMarket || !borrow) return <NotAvailableView onClose={close} />;
    if (breakdownOpen)
      return (
        <Frame>
          <Breakdown maturity={Number(displayMaturity)} onBack={() => setBreakdownOpen(false)} onClose={close} />
        </Frame>
      );
    return (
      <DetailsView
        borrow={borrow}
        language={language}
        maturity={Number(displayMaturity)}
        onBreakdown={() => setBreakdownOpen(true)}
        onClose={close}
        onInfoPress={() => setInfoOpen(true)}
        onRepayPress={navigateToRepay}
        onRolloverPress={navigateToRollover}
        checkingRollover={checkingRollover}
        statement={displayChain === chain.id}
      />
    );
  };

  return (
    <>
      <ModalSheet open={open} onClose={close}>
        {renderContent()}
      </ModalSheet>
      {open && borrow && (
        <InfoSheet
          open={infoOpen}
          onClose={() => setInfoOpen(false)}
          title={borrow.isUpcoming ? t("Early repayment discount") : t("Late payment fees")}
        >
          {borrow.isUpcoming ? (
            <Text body className="text-muted">
              {t(
                "You can repay early and save on interest. The final amount updates automatically before you confirm.",
              )}
            </Text>
          ) : (
            <>
              <Text body className="text-muted">
                {t(
                  "Late fees are charged daily after the due date. The rate applies to your full balance (principal + interest) and keeps adding up until you pay.",
                )}
              </Text>
              <Text emphasized body className="text-muted">
                {t("Example: On a $100 balance, a 0.45% daily fee adds $0.45 per day.")}
              </Text>
            </>
          )}
          <Button
            onPress={() => {
              presentArticle("10245778").catch(reportError);
            }}
          >
            <Button.Label>{t("Learn more")}</Button.Label>
          </Button>
          <Text footnote emphasized className="text-link text-center" onPress={() => setInfoOpen(false)}>
            {t("Close")}
          </Text>
        </InfoSheet>
      )}
    </>
  );
}

function Frame({ children, ...properties }: ViewProps) {
  return (
    <View className="bg-background pt-6 px-6" {...properties}>
      {children}
    </View>
  );
}

function NotAvailableView({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Frame>
      <View className="flex-1 justify-center items-center gap-4">
        <Text className="text-muted text-center" body>
          {t("This payment is no longer available")}
        </Text>
        <Button variant="secondary" onPress={onClose}>
          <Button.Label>{t("Close")}</Button.Label>
        </Button>
      </View>
    </Frame>
  );
}

function DetailsView({
  borrow,
  checkingRollover,
  language,
  maturity,
  onBreakdown,
  onClose,
  onInfoPress,
  onRepayPress,
  onRolloverPress,
  statement,
}: {
  borrow: {
    discount: number;
    dueDate: Date;
    dueStatus: string;
    isUpcoming: boolean;
    positionValue: bigint;
    previewValue: bigint;
  };
  checkingRollover: boolean;
  language: string;
  maturity: number;
  onBreakdown: () => void;
  onClose: () => void;
  onInfoPress: () => void;
  onRepayPress: () => void;
  onRolloverPress: () => void;
  statement: boolean;
}) {
  const { t } = useTranslation();
  const { previewValue, positionValue, discount, dueDate, isUpcoming, dueStatus } = borrow;

  const penaltyPercent = Math.abs(discount);
  const originalAmount = Number(positionValue) / 1e18;

  return (
    <Frame>
      <View className="bg-background gap-6">
        <View className="gap-0.5">
          <View className="flex-row gap-1 items-center">
            <Text emphasized headline className={cn("shrink", isUpcoming ? "text-foreground" : "text-danger")}>
              {dueStatus}
            </Text>
          </View>
          <Text caption className="text-muted">
            {dueDate.toLocaleDateString(language, { year: "numeric", month: "short", day: "numeric" })}
            {` - ${dueDate.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" })}`}
          </Text>
        </View>
        <View className="flex-row gap-3 items-center">
          <Amount amount={Number(previewValue) / 1e18} status={isUpcoming ? "success" : "danger"} className="flex-1" />
          <View className="items-end gap-2">
            {isUpcoming ? (
              discount >= 0.001 ? (
                <>
                  <Text sensitive body className="line-through text-muted">
                    {`$${originalAmount.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  </Text>
                  <Text emphasized subHeadline className="text-success">
                    {t("{{percent}} OFF", {
                      percent: discount.toLocaleString(language, {
                        style: "percent",
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }),
                    })}
                  </Text>
                </>
              ) : null
            ) : (
              <>
                <Text sensitive body className="text-danger">
                  {penaltyPercent.toLocaleString(language, {
                    style: "percent",
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </Text>
                <Text emphasized subHeadline className="text-danger">
                  {t("Late payment fee")}
                </Text>
              </>
            )}
          </View>
          <IconButton
            icon={Info}
            size={16}
            className="text-link"
            aria-label={t("Payment info")}
            onPress={onInfoPress}
          />
        </View>
        <View>
          <View className="flex-row gap-2">
            <Button className="flex-1" onPress={onRepayPress}>
              <Button.Label>{t("Pay")}</Button.Label>
            </Button>
            <Button variant="secondary" className="flex-1" loading={checkingRollover} onPress={onRolloverPress}>
              <Button.Label>{t("Rollover")}</Button.Label>
            </Button>
          </View>
        </View>
        {statement && <StatementActions maturity={maturity} onBreakdown={onBreakdown} onClose={onClose} />}
      </View>
    </Frame>
  );
}
