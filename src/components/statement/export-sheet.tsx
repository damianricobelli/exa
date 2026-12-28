import React from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";

import { setStringAsync } from "expo-clipboard";

import { format } from "date-fns";

import { Copy } from "../../generated/icons/copy";
import { Download } from "../../generated/icons/download";
import { Table } from "../../generated/icons/table";
import errorToast from "../../utils/error-toast";
import reportError from "../../utils/report-error";
import { downloadStatement } from "../../utils/statement";
import { toast } from "../../utils/toast";
import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";

import type statement from "../../utils/statement";

export default function ExportSheet({
  open,
  onClose,
  maturity,
  period,
  data: { cards, payments, paid, due, loan },
}: {
  data: ReturnType<typeof statement> & { due: number; loan: number };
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
    if (loan > 0) lines.push("", `${t("Loan")}: ${money(loan)}`);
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
    if (loan > 0) rows.push(["", "", t("Loan"), "", number(loan)]);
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
        toast.success(t("Copied!"));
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
    <InfoSheet open={open} onClose={onClose} title={t("Share statement")}>
      <View className="-mx-5">
        <Row
          icon={Copy}
          title={t("Copy as plain text")}
          subtitle={t("For a chat, an email or notes")}
          trailing={null}
          onPress={() => {
            copy(text());
          }}
        />
        <Row
          icon={Table}
          title={t("Copy as a table")}
          subtitle={t("For Excel or Google Sheets")}
          trailing={null}
          onPress={() => {
            copy(table());
          }}
        />
        {Platform.OS === "web" && <Row icon={Download} title={t("Download PDF")} trailing={null} onPress={download} />}
      </View>
    </InfoSheet>
  );
}

function cell(value: string) {
  const text = value.replaceAll(/[\t\r\n]+/g, " ").trim();
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}
