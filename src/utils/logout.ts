import { disconnect, getConnection } from "@wagmi/core";

import { clear as clearClipboard } from "./clipboard";
import { logout as logoutIntercom } from "./intercom";
import { logout as logoutOnesignal } from "./onesignal";
import { cancelKYC } from "./persona";
import queryClient, { migrateContacts, persist, shareLogout } from "./query-client";
import reportError from "./report-error";
import { reset as resetSegment } from "./segment";
import { endSession } from "./server";
import { payeeId } from "./use-contacts";
import exaConfig from "./wagmi/exa";

import type { Payee } from "./offramp";

export default async function logout({ forget = false } = {}) {
  cancelKYC();
  shareLogout("started");
  migrateContacts(getConnection(exaConfig).address);
  await endSession();
  await Promise.all([queryClient.cancelQueries(), logoutIntercom()]);
  clearClipboard().catch(reportError);
  logoutOnesignal();
  resetSegment();
  queryClient.getMutationCache().clear();
  queryClient.removeQueries({ queryKey: ["auth"] });
  queryClient.removeQueries({ queryKey: ["draft"] });
  queryClient.removeQueries({ queryKey: ["ramp", "kyc-tokens"] });
  queryClient.removeQueries({ queryKey: ["ramp", "onboarding-intent"] });
  queryClient.removeQueries({ queryKey: ["user", "name"] });
  if (forget) forgetBanks();
  await queryClient.resetQueries({ queryKey: ["credential"] });
  queryClient.unmount();
  await disconnect(exaConfig);
  await persist().catch(reportError);
  shareLogout("ended");
}

export function hasBanks() {
  return banks().length > 0;
}

function banks() {
  return queryClient
    .getQueriesData<Payee[]>({ queryKey: ["contacts", "payees"] })
    .flatMap(([, payees]) => payees ?? []);
}

function forgetBanks() {
  const forgotten = new Set(banks().map(({ currency, destination }) => payeeId(currency, destination)));
  queryClient.setQueriesData<{ accounts: string[] }[]>({ queryKey: ["contacts", "people"] }, (people) =>
    people
      ?.map((person) => ({ ...person, accounts: person.accounts.filter((id) => !forgotten.has(id)) }))
      .filter(({ accounts }) => accounts.length > 0),
  );
  queryClient.removeQueries({ queryKey: ["contacts", "payees"] });
  queryClient.removeQueries({ queryKey: ["ramp", "external-accounts"] });
}
