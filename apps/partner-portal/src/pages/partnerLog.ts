// Partner activity log from the Partner Portal (core.partner_activity, migration core/017): the
// same row shape as the Admin Console's partners/activity.ts, so Admin Console › Partners ›
// Activity History shows what the partner did (partner-flow review, 8 Dec 2026). Ids are text
// (PA-<uuid>), not database-numbered. Rows go in the same save batch as the change where possible.
import { useCallback } from 'react';
import { useAuth } from '@iotify/auth';
import { useSaveBatch, type PartnerActivityRow } from '@iotify/data';

export type LogEntry = Pick<PartnerActivityRow, 'action'> &
  Partial<Pick<PartnerActivityRow, 'description' | 'ref_table' | 'ref_id'>>;

/** Log rows for the signed-in partner, ready for a batch upsert (table partner_activity). */
export function usePartnerLog() {
  const { user, account } = useAuth();
  return useCallback(
    (entries: LogEntry[]): Partial<PartnerActivityRow>[] =>
      entries.map((e) => ({
        id: `PA-${crypto.randomUUID()}`,
        dealer_id: account ?? undefined,
        user_id: user?.id ?? null,
        user_name: user?.name ?? null,
        ...e,
      })),
    [user, account],
  );
}

/** Writes log rows on their own (after a change saved elsewhere). A failed write is ignored. */
export function useWriteLog() {
  const log = usePartnerLog();
  const batch = useSaveBatch();
  return useCallback(
    (entries: LogEntry[]) => {
      if (!entries.length) return;
      batch.mutate({ upserts: [{ table: 'partner_activity', rows: log(entries) }] });
    },
    [batch, log],
  );
}
