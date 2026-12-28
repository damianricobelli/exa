import { captureException } from "@sentry/core";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { organization, siwe } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements, memberAc, ownerAc } from "better-auth/plugins/organization/access";
import { and, eq, isNotNull } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { array, object, safeParse, string, union } from "valibot";
import { parseSiweMessage } from "viem/siwe";

import domain from "@exactly/common/domain";
import chain from "@exactly/common/generated/chain";
import { Address, Hex } from "@exactly/common/validation";

import appOrigin from "./app-origin";
import publicClient from "./public-client";
import * as schema from "../database/schema";

import type { NodePgDatabase } from "drizzle-orm/node-postgres";
const ac = createAccessControl({
  ...defaultStatements,
  webhook: ["create", "delete", "read", "update"],
  kyc: ["create", "delete", "read"],
});

export default function auth(database: NodePgDatabase<typeof schema>, secret: string) {
  return betterAuth({
    database: drizzleAdapter(database, {
      provider: "pg",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.authenticators,
        verification: schema.verifications,
        walletAddress: schema.walletAddresses,
        organization: schema.organizations,
        member: schema.members,
        invitation: schema.invitations,
      },
    }),
    baseURL: appOrigin,
    trustedOrigins: [appOrigin],
    secret,
    hooks: {
      before: createAuthMiddleware(({ path, body }) => {
        const invitation = safeParse(object({ role: union([string(), array(string())]) }), body);
        if (path !== "/organization/invite-member" || !invitation.success) return Promise.resolve({ context: {} });
        const roles = [invitation.output.role].flat().join(",").split(",");
        return Promise.resolve({ context: { body: { role: roles.map((role) => role.trim()).join(",") } } });
      }),
    },
    plugins: [
      siwe({
        domain: new URL(appOrigin).host,
        emailDomainName: domain === "localhost" ? "localhost.com" : domain,
        anonymous: true,
        getNonce: () => Promise.resolve(randomBytes(32).toString("hex")),
        verifyMessage: async ({ message, signature, address, chainId, cacao }) => {
          if (chainId !== chain.id) return false;
          const parsedAddress = safeParse(Address, address);
          const parsedSignature = safeParse(Hex, signature);
          if (!parsedAddress.success || !parsedSignature.success) return false;
          if (!cacao) return false;
          const siweMessage = parseSiweMessage(message);
          if (
            siweMessage.nonce !== cacao.p.nonce ||
            siweMessage.domain !== new URL(appOrigin).host ||
            siweMessage.chainId !== chain.id
          ) {
            return false;
          }
          try {
            return await publicClient.verifyMessage({
              address: parsedAddress.output,
              message,
              signature: parsedSignature.output,
            });
          } catch (error) {
            captureException(error, { level: "error" });
            return false;
          }
        },
      }),
      organization({
        ac,
        roles: {
          admin: ac.newRole({
            webhook: ["create", "delete", "read", "update"],
            kyc: ["create"],
            ...adminAc.statements,
          }),
          owner: ac.newRole({
            webhook: ["create", "delete", "read", "update"],
            kyc: ["create"],
            ...ownerAc.statements,
          }),
          member: ac.newRole({
            ...memberAc.statements,
          }),
        },
        additionalFields: {
          role: { type: "string", required: false, input: false },
        },
        allowUserToCreateOrganization: () => true,
        organizationHooks: {
          beforeAcceptInvitation: async ({ invitation }) => {
            const inviter = await database.query.members.findFirst({
              columns: { role: true },
              where: and(
                eq(schema.members.userId, invitation.inviterId),
                eq(schema.members.organizationId, invitation.organizationId),
              ),
            });
            const roles = inviter?.role.split(",") ?? [];
            if (!roles.includes("owner") && !roles.includes("admin")) {
              throw new APIError("FORBIDDEN", { message: "inviter can no longer invite" });
            }
          },
          afterDeleteOrganization: async ({ organization: { id } }) => {
            await database.delete(schema.sources).where(eq(schema.sources.id, id));
          },
          beforeDeleteOrganization: async ({ organization: { id } }) => {
            const applicant = await database.query.credentials.findFirst({
              columns: { id: true },
              where: and(eq(schema.credentials.source, id), isNotNull(schema.credentials.pandaId)),
            });
            if (applicant) throw new APIError("FORBIDDEN", { message: "organization has applicants" });
          },
        },
      }),
    ],
  });
}
