import { useRootNavigationState, useRouter, type Href } from "expo-router";

export default function useOpenRoot() {
  const router = useRouter();
  const state = useRootNavigationState();
  return (href: Extract<Href, string>) => {
    const { pathname } = new URL(href, "https://exa");
    const main = state.routes.find(({ name }) => name === "(main)")?.state;
    if (tabs.has(pathname) || main?.routes.some(({ name }) => name.endsWith(`)${pathname}`))) router.dismissTo(href);
    else router.navigate(href);
  };
}

const tabs = new Set(["/", "/transfer", "/card", "/activity"]);
