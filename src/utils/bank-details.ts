import bankName from "./bank-name";
import { destinationLabel, type Payee } from "./offramp";

import type { listExternalAccounts } from "./server";
import type { TFunction } from "i18next";

export function payeeDetails({ account, currency, destination, legalId }: Omit<Payee, "name">, t: TFunction) {
  const number = accountNumber(destination) ?? account;
  const bank = currency === "ARS" ? payeeBank({ account, destination }, t) : undefined;
  return [
    ...(bank ? [{ label: t("Bank"), value: bank }] : []),
    ...(legalId
      ? [{ label: currency === "ARS" ? t("CUIT or CUIL") : currency === "BRL" ? "CPF" : t("Tax ID"), value: legalId }]
      : []),
    { label: destinationLabel(destination, currency), value: destination, copy: destination },
    ...(number && number !== destination
      ? [{ label: destinationLabel(number, currency), value: number, copy: number }]
      : []),
  ];
}

export function payeeSummary(payee: Pick<Payee, "account" | "destination">, t: TFunction) {
  const bank = payeeBank(payee, t);
  const number = accountNumber(payee.destination);
  if (!bank) return payee.destination;
  return number
    ? t("{{bank}}, ends in {{lastFour}}", { bank, lastFour: number.slice(-4) })
    : `${bank}, ${payee.destination}`;
}

export function externalDetails(account: ExternalAccount, t: TFunction) {
  const { accountType, bankName: bank, bic, currency, last4, pixKey, routingNumber, sortCode, taxIdLast4 } = account;
  const name = account.verifiedBank ?? bank;
  const ending = last4 && t("Ends in {{lastFour}}", { lastFour: last4 });
  return [
    { label: t("Bank"), value: name },
    { label: currency === "EUR" ? "IBAN" : currency === "MXN" ? "CLABE" : t("Account number"), value: ending },
    { label: t("Pix key"), value: pixKey, copy: pixKey },
    { label: t("Tax ID"), value: taxIdLast4 && t("Ends in {{lastFour}}", { lastFour: taxIdLast4 }) },
    { label: t("Routing number"), value: routingNumber, copy: routingNumber },
    { label: t("Sort code"), value: sortCode, copy: sortCode },
    { label: "BIC", value: bic, copy: bic },
    { label: t("Account type"), value: accountType && (accountType === "checking" ? t("Checking") : t("Savings")) },
  ].flatMap(({ value, ...detail }) => (value ? [{ ...detail, value }] : []));
}

export function externalSummary({ bankName: name, last4, verifiedBank }: ExternalAccount, t: TFunction) {
  const bank = verifiedBank ?? name;
  if (bank && last4) return t("{{bank}}, ends in {{lastFour}}", { bank, lastFour: last4 });
  return bank ?? (last4 ? t("Ends in {{lastFour}}", { lastFour: last4 }) : undefined);
}

export type BankDetail = { copy?: string; label: string; value: string };

type ExternalAccount = Awaited<ReturnType<typeof listExternalAccounts>>[number];

function payeeBank({ account, destination }: Pick<Payee, "account" | "destination">, t: TFunction) {
  const number = accountNumber(destination) ?? account;
  if (!number) return;
  return number.startsWith("000") ? t("Digital wallet") : bankName(number);
}

function accountNumber(destination: string) {
  return /^\d{22}$/.test(destination) ? destination : undefined;
}
