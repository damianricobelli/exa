import { importPKCS8, SignJWT } from "jose";
import { createPrivateKey } from "node:crypto";

import appId from "@exactly/common/onesignal-app-id.web";

import type { Address } from "@exactly/common/validation";

export default function notificationIdentity(key?: string) {
  if (!key) return;
  const pem = createPrivateKey(key.includes("-----BEGIN") ? key : String(Buffer.from(key, "base64"))).export({
    format: "pem",
    type: "pkcs8",
  });
  const signer = importPKCS8(pem, "ES256");
  return async (account: Address) =>
    new SignJWT({ identity: { external_id: account } })
      .setProtectedHeader({ alg: "ES256" })
      .setIssuer(appId)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(await signer);
}
