// React hooks for screens. Screens never write SQL; they call these (or the generated
// per-table hooks in hooks.gen.ts, e.g. useTrackedAsset({ company_id })).
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { createConnection } from './connection';
import {
  countsStatement,
  deleteStatement,
  selectStatement,
  upsertStatement,
  updateStatement,
  deleteWhereStatement,
  markOnceStatement,
  nextIdsStatement,
  primaryKey,
  type Filter,
} from './repository';
import type { RowOf, TableName } from './schema.gen';
import {
  DataError as DataErrorClass,
  type Connection,
  type DataError,
  type Statement,
} from './types';

export type { Filter } from './repository';
export interface TableQueryOptions {
  /** false: don't read yet (e.g. until an id is known). */
  enabled?: boolean;
}

const ConnectionContext = createContext<Connection | null>(null);

/**
 * Wrap each app once. Re-reads from Neon whenever a screen opens (navigation), when you come
 * back to the browser tab, and after every save, so other roles' changes show up.
 * Nothing is kept in the browser beyond this page.
 */
export function DataProvider({
  children,
  connection,
}: {
  children: ReactNode;
  connection?: Connection;
}) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 0,
            refetchOnMount: 'always',
            refetchOnWindowFocus: 'always',
            refetchOnReconnect: 'always',
            retry: 1,
          },
        },
      }),
  );
  const conn = useMemo(() => connection ?? createConnection(), [connection]);
  return (
    <ConnectionContext.Provider value={conn}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </ConnectionContext.Provider>
  );
}

export function useConnection(): Connection {
  const c = useContext(ConnectionContext);
  if (!c) throw new Error('Wrap the app in <DataProvider> from @iotify/data.');
  return c;
}

/** Why saving is blocked inside this part of the page (e.g. a support session), or null. */
const ReadOnlyContext = createContext<string | null>(null);

/**
 * Makes everything inside view-only: every save hook refuses with `reason` and writes nothing.
 * Used for support sessions. Reads still work.
 */
export function ReadOnlyData({ reason, children }: { reason: string | null; children: ReactNode }) {
  return <ReadOnlyContext.Provider value={reason}>{children}</ReadOnlyContext.Provider>;
}
/** The view-only reason here, or null when saving is allowed. */
export const useReadOnly = () => useContext(ReadOnlyContext);

const key = (table: TableName, filter?: unknown) => ['core', table, filter ?? null] as const;

/** Rows of one core table, optionally filtered: useTable('tracked_asset', { company_id: 31 }). */
export function useTable<T extends TableName>(
  table: T,
  filter?: Filter<T>,
  options?: TableQueryOptions,
) {
  const conn = useConnection();
  return useQuery<RowOf<T>[], DataError>({
    queryKey: key(table, filter),
    queryFn: () => {
      const s = selectStatement(table, filter);
      return conn.query<RowOf<T>>(s.sql, s.params);
    },
    ...options,
  });
}

/** One record by id: useRecord('geofences', 'GF1'). `data` is undefined while loading, null if not found. */
export function useRecord<T extends TableName>(table: T, id: string | null | undefined) {
  const pk = primaryKey(table)[0] ?? 'id';
  const q = useTable(table, { [pk]: id } as Filter<T>, { enabled: !!id });
  return { ...q, data: q.data ? (q.data[0] ?? null) : undefined };
}

/** Row count of every core table (debug page). */
export function useTableCounts() {
  const conn = useConnection();
  return useQuery<Record<TableName, number>, DataError>({
    queryKey: ['core', '__counts'],
    queryFn: async () => {
      const s = countsStatement();
      const [row] = await conn.query<{ counts: Record<TableName, number> | string }>(
        s.sql,
        s.params,
      );
      const c = row?.counts;
      return (typeof c === 'string' ? JSON.parse(c) : c) as Record<TableName, number>;
    },
  });
}

export interface ConnectionInfo {
  database: string;
  /** The role statements run as: should be iotify_prototyper (CORE_RULES rule 1). */
  role: string;
  /** The role in the connection string. */
  login: string;
  server_version: string;
}
/** Which database and role we're connected as (never the connection string). */
export function useConnectionInfo() {
  const conn = useConnection();
  return useQuery<ConnectionInfo, DataError>({
    queryKey: ['core', '__info'],
    queryFn: async () =>
      (
        await conn.query<ConnectionInfo>(
          `SELECT current_database() AS database, current_user AS role, session_user AS login, current_setting('server_version') AS server_version`,
        )
      )[0]!,
  });
}

/** Re-read everything (e.g. after a role switch). */
export function useReloadData() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['core'] });
}

// ------------------------------------------------------------------ saves

export interface Upsert<T extends TableName = TableName> {
  table: T;
  rows: Partial<RowOf<T>>[];
}
export interface Removal<T extends TableName = TableName> {
  table: T;
  /** Primary-key values of the rows to delete, e.g. [{ id: 'A001' }]. */
  keys: Partial<RowOf<T>>[];
}
export interface Batch {
  /** New or complete rows: inserted, or updated when the id exists. */
  upserts?: Upsert[];
  /** Some fields of existing rows (never inserts). Use for Edit → Save of a record. */
  updates?: Upsert[];
  deletes?: Removal[];
  /** Rows matching a filter, e.g. a product's own feature list deleted with the product. */
  deleteWhere?: { table: TableName; filter: Filter<TableName> }[];
}

function statementsOf(batch: Batch): { statements: Statement[]; tables: Set<TableName> } {
  const statements: Statement[] = [];
  const tables = new Set<TableName>();
  for (const u of batch.upserts ?? []) {
    const s = upsertStatement(u.table, u.rows);
    if (s) {
      statements.push(s);
      tables.add(u.table);
    }
  }
  for (const u of batch.updates ?? []) {
    const s = updateStatement(u.table, u.rows);
    if (s) {
      statements.push(s);
      tables.add(u.table);
    }
  }
  for (const d of batch.deleteWhere ?? []) {
    statements.push(deleteWhereStatement(d.table, d.filter));
    tables.add(d.table);
  }
  for (const d of batch.deletes ?? []) {
    const s = deleteStatement(d.table, d.keys);
    if (s) {
      statements.push(s);
      tables.add(d.table);
    }
  }
  return { statements, tables };
}

/**
 * Save several changes in ONE transaction (all or nothing): the Save button in Edit mode.
 * On failure, `error.message` is Neon's exact text; show it with Try again and Cancel.
 */
export function useSaveBatch() {
  const conn = useConnection();
  const qc = useQueryClient();
  const readOnly = useReadOnly();
  return useMutation<void, DataError, Batch>({
    mutationFn: async (batch) => {
      if (readOnly) throw new DataErrorClass(readOnly, { code: 'read_only' });
      const { statements } = statementsOf(batch);
      if (statements.length) await conn.transaction(statements);
    },
    onSettled: async (_d, _e, batch) => {
      const { tables } = statementsOf(batch);
      await Promise.all([...tables].map((t) => qc.invalidateQueries({ queryKey: ['core', t] })));
      await qc.invalidateQueries({ queryKey: ['core', '__counts'] });
    },
  });
}

/**
 * The rows of a table that screens have already read (every filter's result together), without
 * reading Neon again: what a record looked like before a save, e.g. for an activity log.
 */
export function useCachedRows() {
  const qc = useQueryClient();
  return useCallback(
    <T extends TableName>(table: T): RowOf<T>[] =>
      qc
        .getQueriesData<RowOf<T>[]>({ queryKey: ['core', table] })
        .flatMap(([, rows]) => (Array.isArray(rows) ? rows : [])),
    [qc],
  );
}

/** Insert or update one record at once (button actions: Add, Send, Accept…). */
export function useSaveRecord() {
  const save = useSaveBatch();
  return {
    ...save,
    mutate: <T extends TableName>(
      table: T,
      row: Partial<RowOf<T>>,
      opts?: Parameters<typeof save.mutate>[1],
    ) => save.mutate({ upserts: [{ table, rows: [row] } as Upsert] }, opts),
    mutateAsync: <T extends TableName>(table: T, row: Partial<RowOf<T>>) =>
      save.mutateAsync({ upserts: [{ table, rows: [row] } as Upsert] }),
  };
}

/** Change some fields of one existing record at once (never inserts): useUpdateRecord().mutate('dealers', { id, brand_name }). */
export function useUpdateRecord() {
  const save = useSaveBatch();
  return {
    ...save,
    mutate: <T extends TableName>(
      table: T,
      row: Partial<RowOf<T>>,
      opts?: Parameters<typeof save.mutate>[1],
    ) => save.mutate({ updates: [{ table, rows: [row] } as Upsert] }, opts),
    mutateAsync: <T extends TableName>(table: T, row: Partial<RowOf<T>>) =>
      save.mutateAsync({ updates: [{ table, rows: [row] } as Upsert] }),
  };
}

/** Delete one record (after the user confirmed). Neon refuses if other records still use it. */
export function useDeleteRecord() {
  const save = useSaveBatch();
  return {
    ...save,
    mutate: <T extends TableName>(
      table: T,
      keys: Partial<RowOf<T>>,
      opts?: Parameters<typeof save.mutate>[1],
    ) => save.mutate({ deletes: [{ table, keys: [keys] } as Removal] }, opts),
    mutateAsync: <T extends TableName>(table: T, keys: Partial<RowOf<T>>) =>
      save.mutateAsync({ deletes: [{ table, keys: [keys] } as Removal] }),
  };
}

/**
 * New ids for tables the database numbers (gps: company, app_user, tracked_asset, device, sim_card, ...).
 * `const [id] = await nextIds('tracked_asset')`, then save the row with that id (and rows pointing to it).
 */
export function useNextIds() {
  const conn = useConnection();
  const readOnly = useReadOnly();
  return useCallback(
    async (table: TableName, count = 1): Promise<number[]> => {
      if (readOnly) throw new DataErrorClass(readOnly, { code: 'read_only' });
      const { sql, params } = nextIdsStatement(table, count);
      const rows = await conn.query<{ id: number | string }>(sql, params);
      return rows.map((r) => Number(r.id));
    },
    [conn, readOnly],
  );
}

/**
 * Sets a timestamp column once (one-time links). Resolves true when this call set it, false when
 * it was already set. Refused during view-only support sessions, like every save.
 */
export function useMarkOnce() {
  const conn = useConnection();
  const qc = useQueryClient();
  const readOnly = useReadOnly();
  return useCallback(
    async <T extends TableName>(table: T, id: string, col: keyof RowOf<T> & string) => {
      if (readOnly) throw new DataErrorClass(readOnly, { code: 'read_only' });
      const { sql, params } = markOnceStatement(table, id, col);
      const rows = await conn.query<{ id: string }>(sql, params);
      await qc.invalidateQueries({ queryKey: ['core', table] });
      return rows.length > 0;
    },
    [conn, qc, readOnly],
  );
}
