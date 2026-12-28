import React, { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePathname, useRouter, type Href } from "expo-router";

import shortenHex from "@exactly/common/shorten-hex";

import Logo from "../../assets/images/logo.svg";
import { ArrowLeftRight } from "../../generated/icons/arrow-left-right";
import { CalendarCheck } from "../../generated/icons/calendar-check";
import { CircleHelp } from "../../generated/icons/circle-help";
import { Coins } from "../../generated/icons/coins";
import { CreditCard } from "../../generated/icons/credit-card";
import { History } from "../../generated/icons/history";
import { Home } from "../../generated/icons/home";
import { LogOut } from "../../generated/icons/log-out";
import { QrCode } from "../../generated/icons/qr-code";
import { Search } from "../../generated/icons/search";
import { Settings } from "../../generated/icons/settings";
import { ShieldCheck } from "../../generated/icons/shield-check";
import cn from "../../utils/cn";
import useAccount from "../../utils/use-account";
import useColor from "../../utils/use-color";
import useIsBusiness from "../../utils/use-is-business";
import useOpenRoot from "../../utils/use-open-root";
import usePendingOperations from "../../utils/use-pending-operations";
import LogoutSheet from "../settings/logout-sheet";
import AccountSheet from "../shared/account-sheet";
import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";
import Spinner from "../shared/spinner";
import Text from "../shared/text";

import type icon from "../shared/icon";

export default function Sidebar({ onSearch }: { onSearch: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const business = useIsBusiness();
  const { address } = useAccount();
  const { pending } = usePendingOperations();
  const foreground = useColor("foreground");
  const background = useColor("background");
  const openRoot = useOpenRoot();
  const [sheet, setSheet] = useState<"account" | "address" | "logout">();
  const current = sections.find(({ match }) => match.test(pathname))?.href;
  function close() {
    setSheet(undefined);
  }
  const link = (href: Root, title: string, Icon: ReturnType<typeof icon>) => (
    <a
      key={href}
      href={href}
      title={title}
      aria-current={current === href ? "page" : undefined}
      className={cn(
        item,
        "text-muted hover:bg-surface-secondary/60 aria-[current]:bg-surface-secondary aria-[current]:text-foreground",
      )}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openRoot(href);
      }}
    >
      <Icon size={20} className={current === href ? "text-foreground" : "text-muted"} />
      <span className={label}>{title}</span>
    </a>
  );
  return (
    <div className="flex h-full w-18 shrink-0 [scrollbar-width:none] flex-col gap-0.5 overflow-y-auto bg-surface px-3 pt-5 pb-4 font-normal text-callout text-foreground wide:w-59">
      <a
        href="/"
        aria-label={t("Exa, home")}
        className="mb-3.5 flex h-11 shrink-0 items-center gap-2.5 rounded-xl px-2 text-[1.25rem] font-semibold tracking-[-0.01em] outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-focus wide:px-2.5"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          openRoot("/");
        }}
      >
        <Logo width={30} height={30} color={foreground} />
        <span className={label}>Exa</span>
      </a>
      <button
        type="button"
        title={t("Search")}
        className={cn(
          item,
          "mb-3.5 bg-white text-muted hover:bg-white dark:bg-surface-secondary dark:hover:bg-surface-tertiary",
        )}
        onClick={onSearch}
      >
        <Search size={20} className="text-muted" />
        <span className={label}>{t("Search")}</span>
        <kbd className="hidden font-normal text-[0.8125rem] text-subtle wide:inline">
          {/Mac|iPhone|iPad/.test(navigator.userAgent) ? "\u2318K" : "Ctrl K"}
        </kbd>
      </button>
      <nav aria-label={t("Main")} className="flex flex-col gap-0.5">
        {link("/", t("Home"), Home)}
        {link("/portfolio", t("Your money"), Coins)}
        {link("/transfer", t("Transfer"), ArrowLeftRight)}
        {link("/card", t("Card"), CreditCard)}
        {link("/pay-mode", t("Installments"), CalendarCheck)}
        {link("/activity", t("Activity"), History)}
      </nav>
      <div className="min-h-4 flex-1" />
      {pending > 0 && (
        <button
          type="button"
          title={t("In progress")}
          className={cn(item, "mb-2 hover:bg-surface-secondary/60")}
          onClick={() => {
            openRoot("/pending-proposals");
          }}
        >
          <Spinner size="sm" className="text-link" />
          <span className={label}>{t("{{count}} operations in progress", { count: pending })}</span>
        </button>
      )}
      <nav aria-label={t("Account")} className="flex flex-col gap-0.5">
        {link("/help", t("Help"), CircleHelp)}
        {link("/settings", t("Settings"), Settings)}
      </nav>
      <button
        type="button"
        title={t("Your account")}
        disabled={!address}
        className={cn(item, "mt-2 h-13 hover:bg-surface-secondary/60 wide:px-2")}
        onClick={() => {
          setSheet("account");
        }}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground">
          <Logo width={14} height={14} color={background} />
        </span>
        <span className={label}>{business ? t("Your business") : t("Your Exa account")}</span>
      </button>
      <InfoSheet popover open={sheet === "account"} title={t("Your account")} onClose={close}>
        <Text footnote className="font-mono text-muted">
          {address ? shortenHex(address, 6, 4) : ""}
        </Text>
        <div className="-mx-5">
          <Row
            icon={QrCode}
            title={t("See address and QR")}
            trailing={null}
            onPress={() => {
              setSheet("address");
            }}
          />
          {!business && (
            <Row
              icon={ShieldCheck}
              title={t("Identity verification")}
              trailing={null}
              onPress={() => {
                close();
                router.navigate("/identity");
              }}
            />
          )}
          <Row
            icon={LogOut}
            title={t("Log out")}
            trailing={null}
            onPress={() => {
              setSheet("logout");
            }}
          />
        </div>
      </InfoSheet>
      <AccountSheet open={sheet === "address"} onClose={close} />
      <LogoutSheet open={sheet === "logout"} onClose={close} />
    </div>
  );
}

const item =
  "flex size-12 shrink-0 cursor-pointer items-center justify-center gap-3 rounded-xl px-0 text-left no-underline outline-offset-[-2px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-focus wide:h-11 wide:w-full wide:justify-start wide:px-3";
const label = "hidden min-w-0 flex-1 truncate wide:block";

const sections = [
  { href: "/", match: /^\/$/ },
  { href: "/portfolio", match: /^\/(portfolio|explore|asset|swaps)/ },
  { href: "/transfer", match: /^\/(transfer|send-funds|add-funds|qr)/ },
  { href: "/card", match: /^\/(card$|next-purchases)/ },
  { href: "/pay-mode", match: /^\/(pay|statement|loan)/ },
  { href: "/activity", match: /^\/(activity|pending-proposals)/ },
  { href: "/help", match: /^\/help/ },
  { href: "/settings", match: /^\/(settings|identity|access|card-limits|currency|benefits|business|companies)/ },
] as const satisfies readonly { href: Href; match: RegExp }[];

type Root = (typeof sections)[number]["href"];
