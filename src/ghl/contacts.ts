import type { GhlClient } from "./client.js";

export interface GhlContact {
  id: string;
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  dnd?: boolean;
}

interface SearchResponse {
  contacts: GhlContact[];
  total?: number;
  // The v2 search endpoint returns a `searchAfter` cursor for pagination.
  searchAfter?: (string | number)[];
}

export async function fetchSmartListContacts(
  client: GhlClient,
  args: { locationId: string; smartListId: string; max: number },
): Promise<GhlContact[]> {
  const out: GhlContact[] = [];
  let searchAfter: (string | number)[] | undefined;
  const pageSize = 100;
  while (out.length < args.max) {
    const body: Record<string, unknown> = {
      locationId: args.locationId,
      filters: [{ field: "smartListIds", operator: "contains", value: args.smartListId }],
      pageLimit: Math.min(pageSize, args.max - out.length),
    };
    if (searchAfter) body.searchAfter = searchAfter;

    const res = await client.post<SearchResponse>("/contacts/search", body);
    const batch = res.contacts ?? [];
    if (batch.length === 0) break;
    out.push(...batch);
    if (!res.searchAfter || batch.length < pageSize) break;
    searchAfter = res.searchAfter;
  }
  return out.slice(0, args.max);
}
