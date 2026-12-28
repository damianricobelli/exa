import { disconnect, getConnection } from "@wagmi/core";

import { clear as clearClipboard } from "./clipboard";
import { logout as logoutIntercom } from "./intercom";
import { logout as logoutOnesignal } from "./onesignal";
import { cancelKYC } from "./persona";
import queryClient, { migrateContacts, persist, shareLogout } from "./query-client";
import reportError from "./report-error";
import { reset as resetSegment } from "./segment";
import { endSession } from "./server";
import exaConfig from "./wagmi/exa";

export default async function logout() {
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
  await queryClient.resetQueries({ queryKey: ["credential"] });
  queryClient.unmount();
  await disconnect(exaConfig);
  await persist().catch(reportError);
  shareLogout("ended");
}
