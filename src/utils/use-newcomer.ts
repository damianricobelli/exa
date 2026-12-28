import { useQuery } from "@tanstack/react-query";

import useContacts from "./use-contacts";
import useKYC from "./use-kyc";

import type { ActivityItem } from "./query-client";

export default function useNewcomer() {
  const { contacts } = useContacts();
  const { data: activity } = useQuery<ActivityItem[]>({ queryKey: ["activity"] });
  const { isFetched: known, status: kyc } = useKYC();
  return { fresh: known && activity?.length === 0 && contacts.length === 0, kyc };
}
