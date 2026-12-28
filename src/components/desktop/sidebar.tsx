import React, { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePathname, useRouter } from "expo-router";

import { sections } from "@exactly/common/boot";
import shortenHex from "@exactly/common/shorten-hex";

import { avatar, brand, container, item, label, profile, search, shortcut } from "./sidebar-styles";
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
import Options from "../shared/options";
import Spinner from "../shared/spinner";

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
    <div className={container}>
      <a
        href="/"
        aria-label={t("Exa, home")}
        className={brand}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          openRoot("/");
        }}
      >
        <Logo width={30} height={30} color={foreground} />
        <span className={label}>Exa</span>
      </a>
      <button type="button" title={t("Search")} className={cn(item, search)} onClick={onSearch}>
        <Search size={20} className="text-muted" />
        <span className={label}>{t("Search")}</span>
        <kbd className={shortcut}>{/Mac|iPhone|iPad/.test(navigator.userAgent) ? "\u2318K" : "Ctrl K"}</kbd>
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
          aria-label={t("{{count}} operations in progress", { count: pending })}
          className={cn(item, "mb-2 hover:bg-surface-secondary/60")}
          onClick={() => {
            openRoot("/pending-proposals");
          }}
        >
          <Spinner size="sm" className="text-link" />
          <span className={label}>{t("In progress")}</span>
          <span className="hidden text-muted tabular-nums wide:block">{pending}</span>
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
        className={cn(item, profile)}
        onClick={() => {
          setSheet("account");
        }}
      >
        <span className={avatar}>
          <Logo width={14} height={14} color={background} />
        </span>
        <span className={label}>{business ? t("Your business") : t("Your Exa account")}</span>
      </button>
      <Options
        open={sheet === "account"}
        title={t("Your account")}
        items={[
          {
            detail: address && shortenHex(address, 6, 4),
            icon: QrCode,
            key: "address",
            label: t("See address and QR"),
            onPress: () => {
              setSheet("address");
            },
          },
          ...(business
            ? []
            : [
                {
                  icon: ShieldCheck,
                  key: "identity",
                  label: t("Identity verification"),
                  onPress: () => {
                    router.navigate("/identity");
                  },
                },
              ]),
          {
            icon: LogOut,
            key: "logout",
            label: t("Log out"),
            onPress: () => {
              setSheet("logout");
            },
          },
        ]}
        onClose={close}
      />
      <AccountSheet open={sheet === "address"} onClose={close} />
      <LogoutSheet open={sheet === "logout"} onClose={close} />
    </div>
  );
}

type Root = (typeof sections)[number]["href"];
