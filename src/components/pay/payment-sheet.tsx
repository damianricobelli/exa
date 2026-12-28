import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import chain, { alchemyChains } from "@exactly/common/generated/chain";

import formatDate from "../../utils/format-date";
import { network } from "../../utils/network-options";
import reportError from "../../utils/report-error";
import usd from "../../utils/usd";
import useAsset from "../../utils/use-asset";
import useDebts from "../../utils/use-debts";
import useNetwork from "../../utils/use-network";
import usePendingOperations from "../../utils/use-pending-operations";
import useRolloverCheck from "../../utils/use-rollover-check";
import RollDebt, { rolloverMaturity } from "../roll-debt/roll-debt";
import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";

export default function PaymentSheet() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const parameters = useLocalSearchParams();
  const maturity = Array.isArray(parameters.maturity) ? parameters.maturity[0] : parameters.maturity;
  const chainId = useNetwork();
  const [shown, setShown] = useState({ chainId, maturity });
  if (maturity && (maturity !== shown.maturity || chainId !== shown.chainId)) setShown({ chainId, maturity });
  const { checking, check, cancel } = useRolloverCheck(shown.chainId);
  const [rolling, setRolling] = useState(false);
  const [opened, setOpened] = useState(maturity);
  if (maturity !== opened) {
    setOpened(maturity);
    if (maturity) setRolling(false);
  }
  const { timestamp } = useAsset(network(shown.chainId).marketUSDC, shown.chainId);
  const { isProcessing } = usePendingOperations();
  const { debts, penalty } = useDebts();
  const debt = debts.find((item) => item.chainId === shown.chainId && String(item.maturity) === shown.maturity);

  useEffect(() => cancel, [cancel, shown]);

  const close = useCallback(() => {
    cancel();
    router.setParams({ ...parameters, maturity: undefined, chainId: undefined });
  }, [cancel, parameters, router]);

  const date = shown.maturity
    ? formatDate(Number(shown.maturity) * 1000, language, { month: "long", day: "numeric" })
    : "";
  const params = { maturity: shown.maturity, chainId: String(shown.chainId) };
  const owed = debt ? Number(debt.position) / 10 ** debt.decimals : 0;
  const total = debt ? Number(debt.previewValue) / 10 ** debt.decimals : 0;
  const processing = !!debt && isProcessing(debt.maturity, debt.chainId);
  const difference = Math.abs(Math.round(owed * 100) - Math.round(total * 100)) / 100;
  return (
    <InfoSheet
      open={!!maturity}
      onClose={close}
      title={
        rolling && debt
          ? t("Move to {{date}}", {
              date: formatDate(Number(rolloverMaturity(debt.maturity, timestamp)) * 1000, language, {
                month: "long",
                day: "numeric",
              }),
            })
          : debt?.overdue
            ? t("Overdue installment")
            : t("Installment due {{date}}", { date })
      }
    >
      {debt && rolling ? (
        <RollDebt
          chainId={debt.chainId}
          maturity={debt.maturity}
          onBack={() => {
            setRolling(false);
          }}
          onClose={close}
        />
      ) : debt ? (
        <>
          <View>
            <Term label={t("Installment")} sensitive value={usd(owed, language)} />
            {!processing && difference >= 0.005 && (
              <Term
                label={
                  debt.overdue
                    ? t("Late fee, {{count}} days", {
                        count: Math.max(1, Math.ceil(Number(debt.now - debt.maturity) / 86_400)),
                      })
                    : t("Discount for paying early")
                }
                sensitive
                value={debt.overdue ? usd(difference, language) : `− ${usd(difference, language)}`}
              />
            )}
            {!processing && <Term emphasized label={t("You pay today")} sensitive value={usd(total, language)} />}
            {debt.chainId !== chain.id && (
              <Term label={t("Network")} value={alchemyChains.get(debt.chainId)?.name ?? ""} />
            )}
          </View>
          <Text footnote className="text-muted">
            {processing
              ? t("Your payment is on its way. You don't need to do anything.")
              : debt.overdue
                ? t("{{rate}} is added for each day late, on the total.", {
                    rate: penalty.toLocaleString(language, { style: "percent", maximumFractionDigits: 2 }),
                  })
                : t("If you don't pay before {{date}}, {{rate}} is added per day.", {
                    date,
                    rate: penalty.toLocaleString(language, { style: "percent", maximumFractionDigits: 2 }),
                  })}
          </Text>
          {!processing && (
            <View className="gap-2 pt-1">
              <Button
                onPress={() => {
                  close();
                  router.navigate({ pathname: "/pay", params });
                }}
              >
                <Button.Label>{t("Pay {{amount}}", { amount: usd(total, language) })}</Button.Label>
              </Button>
              <Button
                variant="secondary"
                onPress={() => {
                  close();
                  router.navigate({ pathname: "/pay", params: { ...params, partial: "true" } });
                }}
              >
                <Button.Label>{t("Pay a part")}</Button.Label>
              </Button>
              <Button
                variant="secondary"
                loading={checking}
                onPress={() => {
                  check()
                    .then((ok) => {
                      if (ok) setRolling(true);
                    })
                    .catch(reportError);
                }}
              >
                <Button.Label>{t("Move to the next date")}</Button.Label>
              </Button>
            </View>
          )}
        </>
      ) : (
        <Text subHeadline className="text-muted">
          {t("This payment is no longer available")}
        </Text>
      )}
    </InfoSheet>
  );
}
