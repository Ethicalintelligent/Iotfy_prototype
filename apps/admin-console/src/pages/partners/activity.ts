// Partner activity log (core.partner_activity, migration core/017). Each Partners action adds its
// log row to the same save batch as the change, so both are written or neither. Partner sign-ins
// are logged by @iotify/auth. Nothing here is invented: only what really happened is written.
import { useCallback } from 'react';
import { useAuth } from '@iotify/auth';
import type { PartnerActivityRow } from '@iotify/data';

export type LogEntry = Pick<PartnerActivityRow, 'action'> &
  Partial<Pick<PartnerActivityRow, 'description' | 'ref_table' | 'ref_id'>>;

/** Turns entries into log rows (id, partner, signed-in user) ready for a batch upsert. */
export function usePartnerLog() {
  const { user } = useAuth();
  return useCallback(
    (dealerId: string, entries: LogEntry[]): Partial<PartnerActivityRow>[] =>
      entries.map((e) => ({
        id: `PA-${crypto.randomUUID()}`,
        dealer_id: dealerId,
        user_id: user?.id ?? null,
        user_name: user?.name ?? null,
        ...e,
      })),
    [user],
  );
}
