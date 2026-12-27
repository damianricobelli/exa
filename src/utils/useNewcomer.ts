import { useQuery } from "@tanstack/react-query";

import { useOpenOfframp } from "./offramp";
import useContacts from "./useContacts";
import useKYC from "./useKYC";

import type { ActivityItem } from "./queryClient";

export default function useNewcomer() {
  const unfinished = useOpenOfframp();
  const { contacts } = useContacts();
  const { data: activity } = useQuery<ActivityItem[]>({ queryKey: ["activity"] });
  const { isFetched: known, status: kyc } = useKYC();
  return { fresh: known && activity?.length === 0 && contacts.length === 0 && !unfinished, kyc };
}
