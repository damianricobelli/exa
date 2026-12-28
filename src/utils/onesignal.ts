import { AppState, Linking, Platform } from "react-native";
import type * as OneSignalNative from "react-native-onesignal";
import type OneSignalWeb from "react-onesignal";

import { hashKey } from "@tanstack/react-query";

import appId from "@exactly/common/onesignal-app-id";

import queryClient, { hydrated, persist } from "./query-client";
import reportError from "./report-error";
import { getNotificationIdentity, hasSession } from "./server";
import { cover } from "./update";

const {
  enablePrompt,
  logout: signOut,
  manage,
  signIn,
  updateToken,
} = (
  Platform.OS === "web"
    ? () => {
        const OneSignal = require("react-onesignal") as typeof OneSignalWeb; // eslint-disable-line unicorn/prefer-module
        queryClient.setQueryDefaults(["onesignal", "prompt"], {
          initialData: false,
          gcTime: Infinity,
          staleTime: Infinity,
          queryFn: () => false,
        });
        const init =
          appId && typeof window !== "undefined" && window.isSecureContext
            ? OneSignal.init({
                appId,
                allowLocalhostAsSecureOrigin: __DEV__ || process.env.EXPO_PUBLIC_ENV === "e2e",
                notifyButton: {
                  enable: true,
                  prenotify: true,
                  showCredit: false,
                  text: {
                    "tip.state.unsubscribed": "Subscribe to notifications",
                    "tip.state.subscribed": "You're subscribed to notifications",
                    "tip.state.blocked": "You've blocked notifications",
                    "message.prenotify": "Click to subscribe to notifications",
                    "message.action.subscribed": "Thanks for subscribing!",
                    "message.action.subscribing": "Subscribing...",
                    "message.action.resubscribed": "You're subscribed to notifications",
                    "message.action.unsubscribed": "You won't receive notifications again",
                    "dialog.main.title": "Manage Site Notifications",
                    "dialog.main.button.subscribe": "SUBSCRIBE",
                    "dialog.main.button.unsubscribe": "UNSUBSCRIBE",
                    "dialog.blocked.title": "Unblock Notifications",
                    "dialog.blocked.message": "Follow these instructions to allow notifications:",
                  },
                  displayPredicate: () =>
                    new Promise((resolve) => {
                      displayPrompt = () => {
                        displayPrompt = undefined;
                        resolve(!OneSignal.Notifications.permission && OneSignal.Notifications.isPushSupported());
                      };
                    }),
                },
              })
                .then(() => true)
                .catch((error: unknown) => {
                  reportError(error);
                  return false;
                })
            : undefined;
        let displayPrompt: (() => void) | undefined;
        init
          ?.then((ready) => {
            if (!ready) return;
            OneSignal.User.addEventListener("userJwtInvalidated", () => {
              identify().catch(reportError);
            });
          })
          .catch(reportError);
        return {
          enablePrompt: () => {
            init?.then((ready) => (ready ? displayPrompt?.() : undefined)).catch(reportError);
          },
          logout: () => {
            init?.then((ready) => (ready ? OneSignal.logout() : undefined)).catch(reportError);
          },
          manage: () => Promise.resolve(),
          signIn: async (id: string, token?: string) => {
            if (await init) await OneSignal.login(id, token);
          },
          updateToken: async (id: string, token: string) => {
            if (await init) await OneSignal.updateUserJwt(id, token);
          },
        };
      }
    : () => {
        const { OneSignal } = require("react-native-onesignal") as typeof OneSignalNative; // eslint-disable-line unicorn/prefer-module
        queryClient.setQueryDefaults(["onesignal", "dismiss"], {
          initialData: 0,
          gcTime: Infinity,
          staleTime: Infinity,
          queryFn: () => queryClient.getQueryData(["onesignal", "dismiss"]),
        });
        queryClient.setQueryDefaults(["onesignal", "prompt"], {
          initialData: true,
          gcTime: Infinity,
          staleTime: Infinity,
          queryFn: () => queryClient.getQueryData(["onesignal", "prompt"]) ?? false,
        });
        if (appId) OneSignal.initialize(appId);
        const ready =
          appId && process.env.EXPO_PUBLIC_ENV === "e2e"
            ? new Promise<void>((resolve) => {
                let done = false;
                const finish = () => {
                  if (done) return;
                  done = true;
                  OneSignal.User.pushSubscription.removeEventListener("change", listener);
                  resolve();
                };
                const listener: Parameters<typeof OneSignal.User.pushSubscription.addEventListener>[1] = (event) => {
                  if (!event.current.id) return;
                  finish();
                };
                OneSignal.User.pushSubscription.addEventListener("change", listener);
                OneSignal.User.pushSubscription.getIdAsync().then((id) => {
                  if (!id) return;
                  finish();
                }, reportError);
              })
            : Promise.resolve();
        let uncover: (() => void) | undefined;
        function release() {
          uncover?.();
          uncover = undefined;
        }
        let shown = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        function prompt(value: boolean, delay?: number) {
          clearTimeout(timer);
          timer = undefined;
          if (delay === undefined) queryClient.setQueryData(["onesignal", "prompt"], value);
          else timer = setTimeout(prompt, delay, value);
        }
        OneSignal.InAppMessages.addEventListener("willDisplay", () => {
          shown = true;
          prompt(true);
          if (Platform.OS !== "android") return;
          release();
          uncover = cover();
        });
        OneSignal.InAppMessages.addEventListener("didDismiss", () => {
          shown = false;
          queryClient.setQueryData(["onesignal", "dismiss"], Date.now());
          persist().catch(reportError);
          OneSignal.InAppMessages.removeTrigger("onboard");
          release();
          if (AppState.currentState === "active") prompt(false, 1000);
        });
        AppState.addEventListener("change", (status) => {
          if (shown || !queryClient.getQueryData(["onesignal", "prompt"])) return;
          if (status === "active") prompt(false);
          else clearTimeout(timer);
        });
        return {
          enablePrompt: () => {
            Promise.all([hydrated, ready]).then(
              () => {
                const lastDismiss = queryClient.getQueryData<number>(["onesignal", "dismiss"]) ?? 0;
                if (!appId || lastDismiss + DISMISS_EXPIRY >= Date.now()) {
                  prompt(false);
                  return;
                }
                OneSignal.InAppMessages.addTrigger("onboard", "1");
                if (!shown) prompt(false, 3000);
              },
              () => {
                prompt(false);
              },
            );
          },
          logout: () => {
            if (appId) OneSignal.logout();
          },
          manage: async () => {
            await (appId && (await OneSignal.Notifications.canRequestPermission())
              ? OneSignal.Notifications.requestPermission(false)
              : Linking.openSettings());
          },
          signIn: async (id: string) => {
            if (!appId) return;
            if (process.env.EXPO_PUBLIC_ENV === "e2e") await ready;
            OneSignal.login(process.env.EXPO_PUBLIC_ENV === "e2e" ? Math.random().toString(36).slice(2) : id);
          },
          updateToken: () => Promise.resolve(),
        };
      }
)();

export { enablePrompt, manage };

let account: string | undefined;
let current: string | undefined;

queryClient.getQueryCache().subscribe((event) => {
  if (event.type !== "updated" || event.action.type !== "success") return;
  if (event.query.queryHash === hashKey(["auth"])) identify().catch(reportError);
});

export function login(userId: string) {
  account = userId;
  identify().catch(reportError);
}

export function logout() {
  account = undefined;
  current = undefined;
  queryClient.removeQueries({ queryKey: ["onesignal", "identity"] });
  signOut();
}

async function identify() {
  const userId = account;
  if (!appId || !userId) return;
  await hydrated.catch(() => undefined);
  const queryKey = ["onesignal", "identity", userId];
  const identity = hasSession()
    ? await queryClient.query({ queryKey, queryFn: getNotificationIdentity, gcTime: Infinity, staleTime: 0, retry: 2 })
    : queryClient.getQueryData<Awaited<ReturnType<typeof getNotificationIdentity>>>(queryKey);
  if (!identity || account !== userId) return;
  const { id, token } = identity;
  if (current !== id) {
    await signIn(id, token ?? undefined);
    current = id;
  } else if (token) await updateToken(id, token);
}

export const DISMISS_EXPIRY = 30 * 24 * 60 * 60 * 1000;
