import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { useMutation, useQuery } from "@tanstack/react-query";

import shortenHex from "@exactly/common/shortenHex";

import { bridgeMethods, isValidCurrency } from "./currencies";
import queryClient from "./queryClient";
import reportError from "./reportError";
import searchText from "./searchText";
import { APIError, deleteExternalAccount, listExternalAccounts } from "./server";
import { toast } from "./toast";
import useAccount from "./useAccount";
import useRampProviders from "./useRampProviders";
import exa from "./wagmi/exa";

import type { Payee } from "./offramp";

export default function useContacts(search = "") {
  const { t } = useTranslation();
  const router = useRouter();
  const { address } = useAccount();
  const { address: exaAccount } = useAccount({ config: exa });
  const { providers } = useRampProviders("offramp");
  const { data: saved } = useQuery<CryptoContact[] | undefined>({ queryKey: ["contacts", "saved", address] });
  const { data: recent } = useQuery<CryptoContact[] | undefined>({ queryKey: ["contacts", "recent", address] });
  const { data: payees } = useQuery<Payee[] | undefined>({ queryKey: ["contacts", "payees", exaAccount] });
  const { data: accounts } = useQuery({
    queryKey: ["ramp", "external-accounts"],
    queryFn: listExternalAccounts,
    enabled: providers?.bridge.status === "ACTIVE",
  });
  const { mutate: removeAccount } = useMutation({
    mutationFn: deleteExternalAccount,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ramp", "external-accounts"] }).catch(reportError);
      toast.success(t("Contact deleted"), { duration: 2000 });
    },
    meta: {
      toast: (error) => [
        error instanceof APIError && error.text === "withdrawal in progress"
          ? t("Can't delete this contact while a withdrawal is in progress.")
          : t("Couldn't delete the contact. Please try again."),
        { duration: 3000 },
      ],
    },
    onError: (error) => {
      if (!(error instanceof APIError && error.text === "withdrawal in progress")) reportError(error);
    },
  });
  const contacts: Contact[] = [
    ...(payees ?? []).map(({ currency, destination, name }) => ({
      id: `${currency}:${destination}`,
      currency,
      detail: destination,
      name,
      open: () => {
        queryClient.setQueryData(["offramp", "destination"], destination);
        router.push({ pathname: "/send-funds/offramp-amount", params: { currency } });
      },
      remove: () => {
        queryClient.setQueryData<Payee[]>(["contacts", "payees", exaAccount], (old) =>
          old?.filter((payee) => payee.currency !== currency || payee.destination !== destination),
        );
      },
    })),
    ...(accounts ?? []).map(({ addressValid, bankName, currency, id, ownerName, verifiedBank, verifiedName }) => {
      const method = isValidCurrency(currency) ? bridgeMethods[currency] : undefined;
      const edit = () => {
        router.push({ pathname: "/send-funds/edit-recipient", params: { id, currency, provider: "bridge" } });
      };
      return {
        id,
        currency,
        detail:
          addressValid === false
            ? t("Needs review")
            : (verifiedBank ?? bankName ?? (method ? t("Via {{method}}", { method: t(method) }) : t("Bank account"))),
        name: verifiedName ?? ownerName,
        edit,
        open: () => {
          if (addressValid === false) edit();
          else {
            router.push({
              pathname: "/send-funds/send-amount",
              params: { currency, provider: "bridge", contactId: id },
            });
          }
        },
        remove: () => {
          removeAccount(id);
        },
      };
    }),
    ...[...(saved ?? []), ...(recent ?? [])]
      .filter((contact, index, all) => all.findIndex((other) => other.address === contact.address) === index)
      .map(({ address: receiver, ens }) => ({
        id: receiver,
        currency: "USDC",
        detail: shortenHex(receiver, 6, 4),
        name: ens || shortenHex(receiver, 4, 4),
        open: () => {
          router.push({ pathname: "/send-funds/receiver", params: { receiver: ens || receiver } });
        },
        remove: () => {
          for (const list of ["saved", "recent"]) {
            queryClient.setQueryData<CryptoContact[]>(["contacts", list, address], (old) =>
              old?.filter((contact) => contact.address !== receiver),
            );
          }
        },
      })),
  ];
  const query = searchText(search);
  return query ? contacts.filter(({ detail, id, name }) => searchText(name, detail, id).includes(query)) : contacts;
}

export type Contact = {
  currency: string;
  detail: string;
  edit?: () => void;
  id: string;
  name: string;
  open: () => void;
  remove: () => void;
};

type CryptoContact = { address: string; ens: string };
