import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";

import { setStringAsync } from "expo-clipboard";

import { format } from "date-fns";

import { ChevronRight } from "../../generated/icons/ChevronRight";
import { Download } from "../../generated/icons/Download";
import { LetterText } from "../../generated/icons/LetterText";
import { Table } from "../../generated/icons/Table";
import { Upload } from "../../generated/icons/Upload";
import errorToast from "../../utils/errorToast";
import reportError from "../../utils/reportError";
import { downloadStatement } from "../../utils/statement";
import { toast } from "../../utils/toast";
import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Separator from "../shared/Separator";
import Text from "../shared/Text";

import type statement from "../../utils/statement";

export default function ExportSheet({
  open,
  onClose,
  maturity,
  period,
  data: { cards, payments, paid, due },
}: {
  data: ReturnType<typeof statement>;
  maturity: number;
  onClose: () => void;
  open: boolean;
  period: string;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();

  const money = (value: number) => value.toLocaleString(language, { style: "currency", currency: "USD" });
  const number = (value: number) =>
    value.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
  const percent = (value: number) =>
    value.toLocaleString(language, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const day = (value: string) =>
    new Date(value).toLocaleDateString(language, { year: "numeric", month: "long", day: "numeric" });
  const fee = ({ amount, positionAmount }: (typeof payments)[number]) => {
    const off = positionAmount > 0 ? (positionAmount - amount) / positionAmount : 0;
    if (off >= 0.0001) return t("{{percent}} OFF", { percent: percent(off) });
    if (off <= -0.0001) return t("{{percent}} late fee", { percent: percent(-off) });
  };

  function text() {
    const lines = [t("Statement"), period];
    for (const card of cards) {
      lines.push("", t("Card **** {{lastFour}} installments", { lastFour: card.lastFour }));
      for (const { label, rows } of card.dates) {
        for (const row of rows) {
          lines.push(
            [
              day(label),
              row.merchant,
              row.total > 1 && t("Installment {{current}} of {{total}}", { current: row.current, total: row.total }),
              money(row.amount),
            ]
              .filter(Boolean)
              .join(" · "),
          );
        }
      }
      lines.push(`${t("Total installments")}: ${money(card.total)}`);
    }
    if (payments.length > 0) {
      lines.push("", t("Payments"));
      for (const payment of payments) {
        lines.push([day(payment.timestamp), fee(payment), money(-payment.positionAmount)].filter(Boolean).join(" · "));
      }
      lines.push(`${t("Total payments")}: ${money(-paid)}`);
    }
    lines.push("", `${t("Total due")}: ${money(due)}`);
    return lines.join("\n");
  }

  function table() {
    const rows = [[t("Date"), t("Card"), t("Merchant"), t("Installments"), t("Amount")]];
    for (const card of cards) {
      for (const { key, rows: items } of card.dates) {
        for (const row of items) {
          rows.push([
            key,
            `**** ${card.lastFour}`,
            cell(row.merchant),
            `${row.current}/${row.total}`,
            number(row.amount),
          ]);
        }
      }
    }
    for (const payment of payments) {
      const label = fee(payment);
      rows.push([
        format(payment.timestamp, "yyyy-MM-dd"),
        "",
        label ? `${t("Payment")} · ${label}` : t("Payment"),
        "",
        number(-payment.positionAmount),
      ]);
    }
    rows.push(["", "", t("Total due"), "", number(due)]);
    return rows.map((row) => row.join("\t")).join("\n");
  }

  function copy(value: string) {
    setStringAsync(value)
      .then(() => {
        toast.success(t("Copied!"), { duration: 1000 });
      })
      .catch(reportError);
    onClose();
  }

  function download() {
    onClose();
    downloadStatement(maturity).catch((error: unknown) => {
      reportError(error);
      errorToast(error, t("Couldn't download your statement. Please try again."));
    });
  }

  return (
    <ModalSheet open={open} onClose={onClose}>
      <SafeView className="pt-0 bg-background">
        <View className="flex-row gap-4 items-center pt-8 pb-5 px-6">
          <View className="flex-row w-12 h-12 items-center justify-center rounded-xl bg-surface-secondary">
            <Upload size={32} className="text-success" />
          </View>
          <View className="flex-1 gap-1">
            <Text body className="text-muted">
              <Trans i18nKey="Export <strong>statement</strong>" components={{ strong: <Text body emphasized /> }} />
            </Text>
            <Text caption className="text-muted">
              {period}
            </Text>
          </View>
        </View>
        <Separator className="border-border" />
        <View className="gap-5 pt-5 px-6">
          <Option
            icon={LetterText}
            label={t("Copy as plain text")}
            description={t("Paste as text in a chat, mail or notes")}
            onPress={() => {
              copy(text());
            }}
          />
          <Separator className="border-border" />
          <Option
            icon={Table}
            label={t("Copy as a table")}
            description={t("Paste on Excel or Google Sheets")}
            onPress={() => {
              copy(table());
            }}
          />
          {Platform.OS === "web" && (
            <>
              <Separator className="border-border" />
              <Option icon={Download} label={t("Download PDF")} onPress={download} />
            </>
          )}
        </View>
      </SafeView>
    </ModalSheet>
  );
}

function Option({
  icon: Icon,
  label,
  description,
  onPress,
}: {
  description?: string;
  icon: typeof Download;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable className="flex-row gap-2 items-center" role="button" aria-label={label} onPress={onPress}>
      <Icon size={20} />
      <View className="flex-1">
        <Text subHeadline>{label}</Text>
        {description && (
          <Text footnote className="text-muted">
            {description}
          </Text>
        )}
      </View>
      <ChevronRight size={20} className="text-link" />
    </Pressable>
  );
}

function cell(value: string) {
  const text = value.replaceAll(/[\t\r\n]+/g, " ").trim();
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}
