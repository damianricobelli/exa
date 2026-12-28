import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { ChainType } from "@lifi/sdk";
import { useMutation, useQuery } from "@tanstack/react-query";

import chain from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shorten-hex";

import { externalDetails, externalSummary, payeeDetails, payeeSummary, type BankDetail } from "./bank-details";
import { bridgeMethods, isValidCurrency } from "./currencies";
import ensOptions from "./ens-options";
import queryClient, { migrateContacts } from "./query-client";
import reportError from "./report-error";
import searchText from "./search-text";
import { APIError, deleteExternalAccount, listExternalAccounts } from "./server";
import { toast } from "./toast";
import useAccount from "./use-account";
import useRampProviders from "./use-ramp-providers";
import useSendCrypto from "./use-send-crypto";
import exa from "./wagmi/exa";

import type { Payee } from "./offramp";

export default function useContacts(search = "") {
  const { t } = useTranslation();
  const router = useRouter();
  const { address } = useAccount();
  useEffect(() => migrateContacts(address), [address]);
  const { address: exaAccount } = useAccount({ config: exa });
  const { providers } = useRampProviders("offramp");
  const { data: saved } = useQuery<CryptoContact[] | undefined>({ queryKey: ["contacts", "saved", address] });
  const { data: recent } = useQuery<CryptoContact[] | undefined>({ queryKey: ["contacts", "recent", address] });
  const { data: payees } = useQuery<Payee[] | undefined>({ queryKey: ["contacts", "payees", exaAccount] });
  const {
    data: external,
    isError,
    isLoading: loading,
    refetch,
  } = useQuery({
    queryKey: ["ramp", "external-accounts"],
    queryFn: listExternalAccounts,
    enabled: providers?.bridge.status === "ACTIVE",
  });
  const { data: people } = useQuery<Person[] | undefined>({ queryKey: ["contacts", "people", exaAccount] });
  const sendCrypto = useSendCrypto();
  const { mutate: removeAccount } = useMutation({
    mutationFn: deleteExternalAccount,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ramp", "external-accounts"] }).catch(reportError);
      toast.success(t("Contact deleted"));
    },
    meta: {
      toast: (error) => [
        error instanceof APIError && error.text === "withdrawal in progress"
          ? t("Can't delete this contact while a withdrawal is in progress.")
          : t("Couldn't delete the contact. Please try again."),
      ],
    },
    onError: (error) => {
      if (!(error instanceof APIError && error.text === "withdrawal in progress")) reportError(error);
    },
  });
  const accounts: Account[] = [
    ...(payees ?? []).map(({ account, currency, destination, legalId, name }) => ({
      id: payeeId(currency, destination),
      currency,
      detail: payeeSummary({ account, destination }, t),
      details: payeeDetails({ account, currency, destination, legalId }, t),
      name,
      value: destination,
      open: () => {
        queryClient.setQueryData(["offramp", "destination"], destination);
        router.navigate({ pathname: "/send-funds/offramp-amount", params: { currency } });
      },
      remove: () => {
        queryClient.setQueryData<Payee[]>(["contacts", "payees", exaAccount], (old) =>
          old?.filter((payee) => payee.currency !== currency || payee.destination !== destination),
        );
      },
    })),
    ...(external ?? []).map((account) => {
      const { addressValid, currency, id, ownerName, verifiedName } = account;
      const method = isValidCurrency(currency) ? bridgeMethods[currency] : undefined;
      const edit = () => {
        router.navigate({ pathname: "/send-funds/edit-recipient", params: { id, currency, provider: "bridge" } });
      };
      return {
        id,
        currency,
        detail:
          addressValid === false
            ? t("Needs review")
            : (externalSummary(account, t) ??
              (method ? t("Via {{method}}", { method: t(method) }) : t("Bank account"))),
        details: externalDetails(account, t),
        name: verifiedName ?? ownerName,
        edit,
        open: () => {
          if (addressValid === false) edit();
          else {
            router.navigate({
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
      .map(({ address: receiver, chainType, ens }) => ({
        id: receiver,
        chainType,
        currency: "USDC",
        detail:
          ens || people?.some(({ accounts: owned, name }) => name && owned.includes(receiver))
            ? shortenHex(receiver, 6, 4)
            : t("Crypto address"),
        name: ens || shortenHex(receiver, 4, 4),
        value: receiver,
        open: function open() {
          if (!ens) {
            sendCrypto(receiver, chainType ?? ChainType.EVM);
            return;
          }
          queryClient
            .query(ensOptions(ens, chain.id))
            .catch(() => undefined)
            .then((resolved) => {
              if (!resolved) {
                toast.warning(t("Couldn't check the current address of {{name}}.", { name: ens }), {
                  action: { label: t("Try again"), onPress: open },
                });
                return;
              }
              if (resolved.toLowerCase() !== receiver.toLowerCase()) {
                toast.warning(
                  t("{{name}} now has a different address. Enter the name again to send to the new one.", {
                    name: ens,
                  }),
                );
                return;
              }
              sendCrypto(receiver, chainType ?? ChainType.EVM, ens);
            })
            .catch(reportError);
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
  const contacts = accounts
    .reduce<Contact[]>((all, account) => {
      const person = people?.find((item) => item.accounts.includes(account.id));
      const id = person?.id ?? account.id;
      const contact = all.find((item) => item.id === id);
      if (contact) contact.accounts.push(account);
      else all.push({ id, accounts: [account], favorite: !!person?.favorite, name: person?.name ?? account.name });
      return all;
    }, [])
    .sort((a, b) => Number(b.favorite) - Number(a.favorite));
  const query = searchText(search);
  return {
    contacts: query
      ? contacts.filter((contact) =>
          searchText(
            contact.name,
            ...contact.accounts.flatMap(({ detail, name, value }) => [name, detail, value]),
          ).includes(query),
        )
      : contacts,
    failed: isError && !external,
    isPending: loading,
    retry: () => {
      refetch().catch(reportError);
    },
    remove: ({ accounts: owned }: Pick<Contact, "accounts">) => {
      const lists = [
        ["contacts", "payees", exaAccount],
        ["contacts", "people", exaAccount],
        ["contacts", "recent", address],
        ["contacts", "saved", address],
      ].map((key) => [key, queryClient.getQueryData<unknown[]>(key)] as const);
      for (const account of owned) account.remove();
      if (owned.some(({ edit }) => edit)) return;
      toast.success(t("Contact deleted"), {
        action: {
          label: t("Undo"),
          onPress: () => {
            for (const [key, list] of lists) if (list) queryClient.setQueryData(key, list);
          },
        },
      });
    },
    link: (contact: string, account: string) => {
      queryClient.setQueryData<Person[]>(["contacts", "people", exaAccount], (old = []) => {
        const others = old.map((item) => ({ ...item, accounts: item.accounts.filter((id) => id !== account) }));
        const person = others.find(({ id }) => id === contact) ?? { id: contact, accounts: [contact] };
        return [...others.filter(({ id }) => id !== contact), { ...person, accounts: [...person.accounts, account] }];
      });
    },
    save: (receiver: string, chainType: ChainType, ens = "") => {
      queryClient.setQueryData<CryptoContact[]>(["contacts", "saved", address], (old = []) => [
        { address: receiver, chainType, ens },
        ...old.filter((contact) => contact.address !== receiver),
      ]);
    },
    update: ({ accounts: owned, favorite, id, name }: Contact, change: Partial<Pick<Person, "favorite" | "name">>) => {
      for (const { id: receiver } of owned) {
        const contact = recent?.find((item) => item.address === receiver);
        if (!contact || saved?.some((item) => item.address === receiver)) continue;
        queryClient.setQueryData<CryptoContact[]>(["contacts", "saved", address], (old = []) => [contact, ...old]);
      }
      queryClient.setQueryData<Person[]>(["contacts", "people", exaAccount], (old = []) => [
        ...old.filter((person) => person.id !== id),
        { id, accounts: owned.map((account) => account.id), favorite, name, ...change },
      ]);
    },
  };
}

export function payeeId(currency: string, destination: string) {
  return `${currency}:${destination}`;
}

export type Contact = { accounts: Account[]; favorite: boolean; id: string; name: string };

type Account = {
  chainType?: ChainType;
  currency: string;
  detail: string;
  details?: BankDetail[];
  edit?: () => void;
  id: string;
  name: string;
  open: () => void;
  remove: () => void;
  value?: string;
};

type CryptoContact = { address: string; chainType?: ChainType; ens: string };

type Person = { accounts: string[]; favorite?: boolean; id: string; name?: string };
