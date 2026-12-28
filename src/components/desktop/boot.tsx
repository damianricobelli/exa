import React from "react";

import { sections } from "@exactly/common/boot";

import { avatar, brand, container, item, label, profile, search, shortcut } from "./sidebar-styles";
import CorporateCard from "../../assets/images/card-corporate.svg";
import SignatureCard from "../../assets/images/card-signature.svg";
import Logo from "../../assets/images/logo.svg";
import { ArrowDownToLine } from "../../generated/icons/arrow-down-to-line";
import { ArrowLeftRight } from "../../generated/icons/arrow-left-right";
import { ArrowUpRight } from "../../generated/icons/arrow-up-right";
import { CalendarCheck } from "../../generated/icons/calendar-check";
import { CircleHelp } from "../../generated/icons/circle-help";
import { Coins } from "../../generated/icons/coins";
import { CreditCard } from "../../generated/icons/credit-card";
import { Eye } from "../../generated/icons/eye";
import { HandCoins } from "../../generated/icons/hand-coins";
import { Headset } from "../../generated/icons/headset";
import { History } from "../../generated/icons/history";
import { Home } from "../../generated/icons/home";
import { Repeat } from "../../generated/icons/repeat";
import { Search } from "../../generated/icons/search";
import { Settings } from "../../generated/icons/settings";
import en from "../../i18n/en.json";
import argentine from "../../i18n/es-AR.json";
import es from "../../i18n/es.json";
import pt from "../../i18n/pt.json";
import cn from "../../utils/cn";

import type icon from "../shared/icon";

export default function Boot() {
  return (
    <div id="app-loader" aria-hidden inert className="bg-background">
      <div data-boot-frame="app" className="flex size-full">
        <div className="hidden h-full desktop:flex">
          <Sidebar />
        </div>
        <div className="relative min-w-0 flex-1 overflow-hidden desktop:[scrollbar-gutter:stable]">
          <div className="mx-auto hidden w-full max-w-315 px-3 pt-7 desktop:block wide:px-5">
            <div data-boot-page="/">
              <DesktopHome />
            </div>
            {titles.map(([href, title]) => (
              <div key={href} data-boot-page={href}>
                <div className="mb-5 flex min-h-12 items-center px-5 font-semibold text-title tracking-tight text-foreground">
                  <Translated text={title} />
                </div>
              </div>
            ))}
            {["", "/portfolio"].map((href) => (
              <div key={href} data-boot-page={href}>
                <div className="mb-5 flex min-h-12 items-center px-5">
                  <Skeleton height={24} width={180} />
                </div>
                <Rows count={4} />
              </div>
            ))}
          </div>
          <div className="desktop:hidden">
            <div data-boot-page="/">
              <PhoneHome />
            </div>
            {["", "/portfolio", ...titles.map(([href]) => href)].map((href) => (
              <div key={href} data-boot-page={href}>
                <div className="h-15" />
                <Rows count={4} />
              </div>
            ))}
          </div>
          {tabs.map(({ href }) => (
            <div key={href} data-boot-page={href} className="desktop:hidden">
              <TabBar />
            </div>
          ))}
        </div>
      </div>
      <div data-boot-frame="door" className="size-full">
        <Door />
      </div>
    </div>
  );
}

function Sidebar() {
  const link = (href: string, text: string, Icon: ReturnType<typeof icon>) => (
    <div key={href} data-boot-item={href} className={cn(item, "text-muted")}>
      <Icon size={20} className="text-current" />
      <span className={label}>
        <Translated text={text} />
      </span>
    </div>
  );
  return (
    <div className={container}>
      <div className={brand}>
        <Logo width={30} height={30} color="var(--foreground)" />
        <span className={label}>Exa</span>
      </div>
      <div className={cn(item, search)}>
        <Search size={20} className="text-muted" />
        <span className={label}>
          <Translated text="Search" />
        </span>
        <kbd className={shortcut}>
          <span data-boot-apple="true">{"\u2318K"}</span>
          <span data-boot-apple="false">Ctrl K</span>
        </kbd>
      </div>
      <div className="flex flex-col gap-0.5">
        {link("/", "Home", Home)}
        {link("/portfolio", "Your money", Coins)}
        {link("/transfer", "Transfer", ArrowLeftRight)}
        {link("/card", "Card", CreditCard)}
        {link("/pay-mode", "Installments", CalendarCheck)}
        {link("/activity", "Activity", History)}
      </div>
      <div className="min-h-4 flex-1" />
      <div className="flex flex-col gap-0.5">
        {link("/help", "Help", CircleHelp)}
        {link("/settings", "Settings", Settings)}
      </div>
      <div className={cn(item, profile)}>
        <span className={avatar}>
          <Logo width={14} height={14} color="var(--background)" />
        </span>
        <span className={label}>
          <span data-boot-account="personal">
            <Translated text="Your Exa account" />
          </span>
          <span data-boot-account="business">
            <Translated text="Your business" />
          </span>
        </span>
      </div>
    </div>
  );
}

function DesktopHome() {
  return (
    <>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-y-5">
        <div className="px-5 pt-2">
          <div className="flex h-15 items-center">
            <Skeleton height={46} width={220} radius={12} />
          </div>
          <div className="pt-2">
            <Skeleton height={16} width={140} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 px-5 pt-4">
          {actions.map(({ text }) => (
            <div
              key={text}
              className="flex min-h-11.5 min-w-31 items-center justify-center gap-2 rounded-control bg-surface px-4.5 font-semibold text-[1rem] text-transparent"
            >
              <span className="size-5" />
              <Translated text={text} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-9 split:flex-row split:items-start split:gap-0 wide:gap-4">
        <div className="split:min-w-0 split:flex-1">
          <Rows count={6} title />
        </div>
        <div className="split:-ml-1 split:w-98 wide:ml-0 wide:w-103">
          <div className="px-5">
            <div className="aspect-[1.5] rounded-2xl bg-card wide:aspect-[1.586]" />
          </div>
        </div>
      </div>
    </>
  );
}

function PhoneHome() {
  return (
    <>
      <div className="flex h-15 items-center justify-between px-5">
        <div className="flex size-11 items-center justify-center rounded-full bg-foreground">
          <Logo width={18} height={18} color="var(--background)" />
        </div>
        <div className="flex items-center gap-2">
          {[Eye, Settings].map((Icon) => (
            <div key={Icon === Eye ? "eye" : "settings"} className={round}>
              <Icon size={22} />
            </div>
          ))}
        </div>
      </div>
      <div className="px-5 pt-3">
        <div className="flex h-15 items-center">
          <Skeleton height={46} width={220} radius={12} />
        </div>
        <div className="mt-6.5 flex min-h-8 items-center">
          <Skeleton height={16} width={140} />
        </div>
      </div>
      <div className="mt-1.5 flex gap-2.5 px-5">
        {actions.map(({ Icon, text }) => (
          <div key={text} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            <div className="flex h-14 items-center justify-center self-stretch rounded-2xl bg-surface">
              <Icon size={24} className="text-subtle" />
            </div>
            <div className="-mx-1.5 self-stretch truncate text-center font-normal text-caption text-foreground max-[350px]:text-[0.7rem]">
              <Translated text={text} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-8">
        <Rows count={4} />
      </div>
    </>
  );
}

function TabBar() {
  return (
    <div className="absolute inset-x-0 bottom-0 p-[max(calc(env(safe-area-inset-bottom)-13px),12px)]">
      <div className="flex h-15.5 rounded-full border border-rim bg-bar p-[3px] shadow-bar">
        {tabs.map(({ href, text, Icon }) => (
          <div
            key={href}
            data-boot-item={href}
            className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-muted"
          >
            <Icon size={23} className="text-current" />
            <span className="max-w-full truncate font-normal text-caption2">
              <Translated text={text} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Door() {
  return (
    <>
      <div className="hidden size-full desktop:flex">
        <div className="flex w-1/2 flex-col px-7 pt-9 pb-7 split:px-18">
          <div className="flex items-center gap-2.5 font-semibold text-[1.375rem] text-foreground">
            <Logo width={34} height={34} color="var(--foreground)" />
            Exa
          </div>
          <div data-boot-page-not="/passkeys" className="my-auto flex max-w-110 flex-col items-start gap-4 py-8">
            <div className="font-semibold text-[clamp(2.25rem,3.6vw,3.25rem)] leading-[1.08] tracking-tight text-balance text-foreground">
              <Pitch part="title" />
            </div>
            <div className="font-normal text-[1.125rem] leading-[1.45] text-muted">
              <Pitch part="description" />
            </div>
            <div className="mt-4 flex flex-col gap-2.5 self-stretch">
              <div className="h-13.5 rounded-control bg-accent" />
              <div className="h-13.5 rounded-control bg-surface" />
            </div>
          </div>
          <div data-boot-page-not="/passkeys" className="pt-4 font-semibold text-footnote text-link">
            <Translated text="Can't sign in?" />
          </div>
        </div>
        <div className="flex w-1/2 items-center justify-center bg-accent p-10">
          {[
            { account: "personal", Card: SignatureCard },
            { account: "business", Card: CorporateCard },
          ].map(({ account, Card }) => (
            <div
              key={account}
              data-boot-account={account}
              className="aspect-[1.586] w-full max-w-115 overflow-hidden rounded-3xl bg-card shadow-dialog"
            >
              <Card width="100%" height="100%" preserveAspectRatio="xMaxYMid" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex size-full flex-col desktop:hidden">
        <div data-boot-page-not="/passkeys" className="flex h-15 items-center justify-end px-4">
          <div className={round}>
            <Headset size={22} />
          </div>
        </div>
        <div
          data-boot-page-not="/passkeys"
          className="flex flex-1 flex-col items-center justify-center gap-3 px-5 text-center"
        >
          <Logo width={72} height={72} color="var(--foreground)" className="mb-3" />
          <div className="max-w-80 font-semibold text-title tracking-tight text-foreground">
            <Pitch part="title" />
          </div>
          <div className="max-w-80 font-normal text-footnote text-muted">
            <Pitch part="description" />
          </div>
        </div>
        <div data-boot-page-not="/passkeys" className="flex flex-col gap-2 px-5 pt-3 pb-6">
          <div className="h-14 rounded-2xl bg-accent" />
          <div className="h-14 rounded-2xl bg-surface" />
        </div>
      </div>
    </>
  );
}

function Pitch({ part }: { part: keyof typeof pitch }) {
  return Object.entries(pitch[part]).map(([account, text]) => (
    <span key={account} data-boot-account={account}>
      <Translated text={text} />
    </span>
  ));
}

function Rows({ count, title = false }: { count: number; title?: boolean }) {
  return (
    <>
      {title && (
        <div className="mb-2 flex min-h-11 items-center px-5">
          <Skeleton height={20} width={120} />
        </div>
      )}
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex h-15 items-center gap-3 px-5">
          <Skeleton height={40} width={40} radius={20} />
          <div className="flex-1">
            <Skeleton height={16} width="45%" />
          </div>
          <Skeleton height={16} width={72} />
        </div>
      ))}
    </>
  );
}

function Skeleton({ height, radius = 8, width }: { height: number; radius?: number; width: number | string }) {
  return <div className="skeleton skeleton--shimmer" style={{ height, width, borderRadius: radius }} />;
}

function Translated({ text }: { text: string }) {
  const spanish = (es as Record<string, string>)[text] ?? text;
  return (
    <>
      {Object.entries({
        en: (en as Record<string, string>)[text] ?? text.replace(/_home$/, ""),
        es: spanish,
        "es-AR": (argentine as Record<string, string>)[text] ?? spanish,
        pt: (pt as Record<string, string>)[text] ?? text,
      }).map(([language, translation]) => (
        <span key={language} data-boot-language={language}>
          {translation}
        </span>
      ))}
    </>
  );
}

const round =
  "flex size-11 items-center justify-center rounded-full border border-rim bg-glass shadow-[0_1px_2px_rgb(0_0_0/0.04)]";
const actions = [
  { text: "Send_home", Icon: ArrowUpRight },
  { text: "Deposit_home", Icon: ArrowDownToLine },
  { text: "Swap_home", Icon: Repeat },
  { text: "Borrow_home", Icon: HandCoins },
];
const tabs = [
  { href: "/", text: "Home", Icon: Home },
  { href: "/transfer", text: "Transfer", Icon: ArrowLeftRight },
  { href: "/card", text: "Card", Icon: CreditCard },
  { href: "/activity", text: "Activity", Icon: History },
];
const pitch = {
  title: {
    personal: "Your assets earn while you spend them",
    business: "One Visa card for every business expense",
  },
  description: {
    personal: "With a free Visa Signature card and accounts in dollars and euros.",
    business:
      "Pay for ads, software and cloud services, with accounts in dollars and euros. You don't need a US company.",
  },
};
const names = {
  "/transfer": "Transfer",
  "/card": "Card",
  "/pay-mode": "Installments",
  "/activity": "Activity",
  "/help": "Help",
  "/settings": "Settings",
};
const titles = Object.entries(names);

export const bootStyle = [
  `html:not([data-boot="app"]) [data-boot-frame="app"], [data-boot="app"] [data-boot-frame="door"] { display: none; }`,
  `html[data-boot-page="/passkeys"] [data-boot-page-not] { visibility: hidden; }`,
  ...["en", "es", "es-AR", "pt"].map(
    (language) =>
      `html:not([data-boot-language="${language}"]) #app-loader [data-boot-language="${language}"] { display: none; }`,
  ),
  ...["personal", "business"].map(
    (account) =>
      `html:not([data-boot-account="${account}"]) #app-loader [data-boot-account="${account}"] { display: none; }`,
  ),
  ...["false", "true"].map(
    (apple) => `html:not([data-boot-apple="${apple}"]) #app-loader [data-boot-apple="${apple}"] { display: none; }`,
  ),
  ...["", ...sections.map(({ href }) => href)].map(
    (page) => `html:not([data-boot-page="${page}"]) #app-loader [data-boot-page="${page}"] { display: none; }`,
  ),
  ...sections.map(
    ({ href }) =>
      `[data-boot-section="${href}"] [data-boot-item="${href}"] { background: var(--surface-secondary); color: var(--foreground); }`,
  ),
].join("\n");
