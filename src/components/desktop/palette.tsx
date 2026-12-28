import React, { useDeferredValue, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { Modal } from "@heroui/react/modal";
import { useQuery } from "@tanstack/react-query";

import { marketUSDCAddress } from "@exactly/common/generated/chain";

import { ArrowDownToLine } from "../../generated/icons/arrow-down-to-line";
import { ArrowUpRight } from "../../generated/icons/arrow-up-right";
import { Banknote } from "../../generated/icons/banknote";
import { Building2 } from "../../generated/icons/building-2";
import { CreditCard } from "../../generated/icons/credit-card";
import { HandCoins } from "../../generated/icons/hand-coins";
import { Headset } from "../../generated/icons/headset";
import { QrCode } from "../../generated/icons/qr-code";
import { Repeat } from "../../generated/icons/repeat";
import { Search } from "../../generated/icons/search";
import { SlidersHorizontal } from "../../generated/icons/sliders-horizontal";
import cn from "../../utils/cn";
import formatDay from "../../utils/format-day";
import { present } from "../../utils/intercom";
import reportError from "../../utils/report-error";
import searchText from "../../utils/search-text";
import usd from "../../utils/usd";
import useActivity from "../../utils/use-activity";
import useContacts from "../../utils/use-contacts";
import useIsBusiness from "../../utils/use-is-business";
import useOpenRoot from "../../utils/use-open-root";
import usePortfolio, { valueOf } from "../../utils/use-portfolio";
import useRecipients from "../../utils/use-recipients";
import useSheet from "../../utils/use-sheet";
import ActivityIcon from "../activity/activity-icon";
import { activityTitle, money } from "../activity/activity-sheet";
import { assetKey, assetTitle } from "../home/asset-row";
import AssetLogo from "../shared/asset-logo";
import Avatar from "../shared/avatar";
import EmptyState from "../shared/empty-state";

import type icon from "../shared/icon";

export default function Palette({ onClose, open }: { onClose: () => void; open: boolean }) {
  const { t } = useTranslation();
  const shown = useSheet(open, false);
  return (
    <Modal.Backdrop
      isOpen={shown}
      isDismissable
      className="animate-none! bg-black/45"
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Modal.Container placement="top" className="animate-none! sm:px-4 sm:pt-[max(6vh,24px)] sm:pb-4">
        <Modal.Dialog
          aria-label={t("Search")}
          className="sheet-scope max-h-[min(480px,calc(100dvh-80px))] w-150 max-w-[calc(100vw-32px)] overflow-hidden rounded-dialog bg-background p-0 font-normal text-callout text-foreground shadow-dialog"
        >
          <Results onClose={onClose} />
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function Results({ onClose }: { onClose: () => void }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const business = useIsBusiness();
  const openRoot = useOpenRoot();
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  const { data: activity } = useActivity();
  const recipients = useRecipients();
  const { contacts } = useContacts();
  const { allAssets } = usePortfolio();
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const query = searchText(useDeferredValue(text));
  const commands = useMemo(
    () => [
      {
        Icon: ArrowUpRight,
        title: t("Send", { context: "home" }),
        words: t("transfer pay"),
        open: () => {
          router.navigate("/send-funds");
        },
      },
      {
        Icon: ArrowDownToLine,
        title: t("Deposit", { context: "home" }),
        words: t("receive account address"),
        open: () => {
          router.navigate("/add-funds");
        },
      },
      {
        Icon: Repeat,
        title: t("Swap", { context: "home" }),
        words: t("buy sell exchange"),
        open: () => {
          router.navigate("/swaps");
        },
      },
      {
        Icon: HandCoins,
        title: t("Get a loan"),
        words: t("borrow credit"),
        open: () => {
          router.navigate({ pathname: "/loan/amount", params: { market: marketUSDCAddress } });
        },
      },
      ...(business
        ? [
            {
              Icon: Building2,
              title: t("Your business"),
              words: t("company verification"),
              open: () => {
                router.navigate("/business");
              },
            },
          ]
        : [
            {
              Icon: QrCode,
              title: t("Pay with QR"),
              words: t("scan"),
              open: () => {
                router.navigate("/qr");
              },
            },
          ]),
      {
        Icon: CreditCard,
        title: t("Next purchases"),
        words: t("pay now installments"),
        open: () => {
          router.navigate("/next-purchases");
        },
      },
      {
        Icon: SlidersHorizontal,
        title: t("Card limits"),
        words: "",
        open: () => {
          router.navigate("/card-limits");
        },
      },
      {
        Icon: Banknote,
        title: t("Local currency"),
        words: "",
        open: () => {
          router.navigate("/currency");
        },
      },
      {
        Icon: Headset,
        title: t("Talk to support"),
        words: t("help chat"),
        open: () => {
          present().catch(reportError);
        },
      },
    ],
    [business, router, t],
  );
  const groups: { items: Option[]; title: string }[] = [
    {
      title: t("Go to"),
      items: commands
        .filter(({ title, words }) => searchText(title, words).includes(query))
        .slice(0, query ? 5 : 4)
        .map(({ Icon, open, title }) => ({ key: title, icon: <Circle icon={Icon} />, title, open })),
    },
    {
      title: t("Contacts"),
      items: contacts
        .filter(({ accounts, name }) =>
          searchText(name, ...accounts.flatMap(({ detail, value }) => [detail, value])).includes(query),
        )
        .slice(0, query ? 4 : 3)
        .map(({ accounts, id, name }) => ({
          key: id,
          icon: <Avatar name={name} currency={accounts[0]?.currency} size={36} />,
          title: name,
          detail: accounts.length > 1 ? t("{{count}} accounts", { count: accounts.length }) : accounts[0]?.detail,
          open: () => {
            if (accounts.length > 1) router.navigate({ pathname: "/send-funds/contact", params: { id } });
            else accounts[0]?.open();
          },
        })),
    },
    {
      title: t("Assets"),
      items: query
        ? allAssets
            .map((asset) => ({ asset, title: assetTitle(asset, t("Dollars (USDC)")) }))
            .filter(({ asset, title }) => searchText(title, asset.symbol).includes(query))
            .slice(0, 4)
            .map(({ asset, title }) => {
              const address = asset.type === "external" ? asset.address : asset.asset;
              return {
                key: assetKey(asset),
                icon: (
                  <AssetLogo
                    network
                    chainId={asset.chainId}
                    symbol={asset.symbol}
                    uri={asset.logoURI}
                    width={36}
                    height={36}
                  />
                ),
                title,
                detail: asset.symbol,
                value: hidden ? "•••" : usd(valueOf(asset), language),
                open: () => {
                  router.navigate({
                    pathname: "/asset",
                    params: {
                      address,
                      chainId: String(asset.chainId),
                      ...(asset.type === "protocol" && { market: asset.market }),
                    },
                  });
                },
              };
            })
        : [],
    },
    {
      title: t("Activity"),
      items: query
        ? (activity ?? [])
            .filter((item) =>
              searchText(
                activityTitle(item, t, recipients(item)?.name),
                String(item.type === "deposit" ? item.amount : item.usdAmount),
              ).includes(query),
            )
            .slice(0, 4)
            .map((item) => ({
              key: item.id,
              icon: <ActivityIcon item={item} variant="row" />,
              title: activityTitle(item, t, recipients(item)?.name),
              detail: formatDay(item.timestamp, language, t),
              value: hidden
                ? "•••"
                : item.type === "deposit"
                  ? money(item.amount, item.currency, language)
                  : usd(Math.abs(item.usdAmount), language),
              open: () => {
                openRoot(`/activity?activity=${encodeURIComponent(item.id)}`);
              },
            }))
        : [],
    },
  ].filter(({ items }) => items.length > 0);
  const options = groups.flatMap(({ items }) => items);
  const selected = Math.min(active, options.length - 1);
  function run(option?: Option) {
    if (!option) return;
    onClose();
    option.open();
  }
  function move(step: number) {
    const next = (selected + step + options.length) % options.length;
    setActive(next);
    listRef.current?.querySelector(`#palette-${next}`)?.scrollIntoView({ block: "nearest" });
  }
  return (
    <>
      <div className="flex h-15.5 shrink-0 items-center gap-3 border-b border-border px-5">
        <Search size={22} className="text-subtle" />
        <input
          ref={focus}
          role="combobox"
          aria-expanded
          aria-controls="palette"
          aria-activedescendant={options.length > 0 ? `palette-${selected}` : undefined}
          aria-label={t("Search")}
          autoComplete="off"
          spellCheck={false}
          placeholder={t("Search for an action, a contact or an operation")}
          className="h-full min-w-0 flex-1 bg-transparent font-normal text-[1.125rem] text-foreground outline-none placeholder:text-subtle"
          value={text}
          onChange={({ target }) => {
            setText(target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || options.length === 0) return;
            switch (event.key) {
              case "ArrowDown":
                move(1);
                break;

              case "ArrowUp":
                move(-1);
                break;

              case "Enter":
                run(options[selected]);
                break;

              default:
                return;
            }
            event.preventDefault();
          }}
        />
      </div>
      <div
        ref={listRef}
        id="palette"
        role="listbox"
        aria-label={t("Results")}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3.5"
      >
        {options.length === 0 && (
          <EmptyState icon={Search} title={t("No results")} description={t("Try another word or ask support.")} />
        )}
        {groups.map(({ items, title }) => (
          <div key={title} role="group" aria-label={title}>
            <div className="px-3 pt-3 pb-1 text-caption text-muted">{title}</div>
            {items.map((option) => {
              const index = options.indexOf(option);
              return (
                <div
                  key={option.key}
                  id={`palette-${index}`}
                  role="option"
                  aria-selected={index === selected}
                  tabIndex={-1}
                  className={cn(
                    "my-px flex min-h-14.5 cursor-pointer items-center gap-3 rounded-inner px-3 py-1",
                    index === selected && "bg-surface",
                  )}
                  onPointerMove={() => {
                    if (index !== selected) setActive(index);
                  }}
                  onClick={() => {
                    run(option);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") run(option);
                  }}
                >
                  {option.icon}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{option.title}</span>
                    {option.detail && <span className="block truncate text-caption text-muted">{option.detail}</span>}
                  </span>
                  {option.value && <span className="tabular-nums">{option.value}</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
}

function Circle({ icon: Icon }: { icon: ReturnType<typeof icon> }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-secondary/60">
      <Icon size={20} />
    </span>
  );
}

function focus(element: HTMLInputElement | null) {
  element?.focus();
}

type Option = {
  detail?: string;
  icon: ReactNode;
  key: string;
  open: () => void;
  title: string;
  value?: string;
};
