// Documents: product files in the existing file store, core.documents (the same table the GPS
// Manage forms use), with owner_table 'nodes', owner_id = product id, kind = document category.
// Bytes are stored in the row as Postgres bytea ("\x…" hex), so files are kept small (2 MB).
import { useState } from 'react';
import {
  Button,
  FileField,
  IconButton,
  Modal,
  Note,
  SearchInput,
  SelectField,
  StatusChip,
  Subhead,
  Table,
  TextField,
  useToast,
} from '@iotify/ui';
import {
  useAppUser,
  useDocuments,
  useLookups,
  useSaveBatch,
  type DocumentsRow,
  type NodesRow,
} from '@iotify/data';
import { useAuth } from '@iotify/auth';
import { enumOptions } from '@iotify/app-kit';
import { shortDateTime } from './stats';
import { useActivity } from './activity';

const MAX_BYTES = 2 * 1024 * 1024;

async function readBytes(f: File) {
  const bytes = new Uint8Array(await f.arrayBuffer());
  let hex = '';
  for (const b of bytes) hex += b.toString(16).padStart(2, '0');
  return `\\x${hex}`;
}
/** The stored bytes as a Blob, whatever shape the connection returned them in. */
function toBlob(doc: DocumentsRow) {
  const c = doc.content as unknown;
  let bytes: Uint8Array;
  if (typeof c === 'string' && c.startsWith('\\x')) {
    const hex = c.slice(2);
    bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  } else if (c && typeof c === 'object' && Array.isArray((c as { data?: unknown }).data)) {
    bytes = new Uint8Array((c as { data: number[] }).data);
  } else if (typeof c === 'string') {
    const bin = atob(c);
    bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  } else bytes = new Uint8Array();
  return new Blob([bytes as BlobPart], { type: doc.mime_type || 'application/octet-stream' });
}
function openDoc(doc: DocumentsRow, download: boolean) {
  const url = URL.createObjectURL(toBlob(doc));
  if (download) {
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.file_name;
    a.click();
  } else window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
const size = (n: number) =>
  n >= 1024 * 1024
    ? `${(n / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(n / 1024))} KB`;

interface Draft {
  id?: string;
  kind: string;
  version: string;
  status: string;
  file: File | null;
}

/** The Product Tree Documents tab: the selected product's files. */
export function DocumentsTab({ node }: { node: NodesRow }) {
  return (
    <DocumentsPanel
      ownerTable="nodes"
      ownerId={node.id}
      logProductId={node.id}
      title="Product Documents"
      noun="product"
    />
  );
}

/**
 * Files of any record in core.documents (a product, a device model…). Product files also go to the
 * product activity log.
 */
export function DocumentsPanel({
  ownerTable,
  ownerId,
  logProductId,
  title,
  noun,
}: {
  ownerTable: string;
  ownerId: string;
  logProductId?: string;
  title: string;
  noun: string;
}) {
  const docs = useDocuments({ owner_table: ownerTable, owner_id: ownerId });
  const logRows = (entries: Parameters<typeof activity>[1]) =>
    logProductId ? activity(logProductId, entries) : [];
  const lookups = useLookups();
  const users = useAppUser();
  const auth = useAuth();
  // Every change and its activity-log row are saved together.
  const save = useSaveBatch();
  const del = useSaveBatch();
  const activity = useActivity();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<DocumentsRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const categories = (lookups.data ?? [])
    .filter((r) => r.list === 'Document Category' && r.active !== false)
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
    .map((r) => ({ value: r.value ?? '', label: r.value ?? '' }));
  const userName = (id?: number | null) =>
    id == null ? '—' : (users.data?.find((u) => u.id === id)?.name ?? String(id));
  const rows = (docs.data ?? [])
    .filter(
      (d) =>
        (!cat || d.kind === cat) &&
        (!q || `${d.file_name} ${d.version_label ?? ''}`.toLowerCase().includes(q.toLowerCase())),
    )
    .sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''));

  const submit = async () => {
    if (!draft) return;
    setError(null);
    if (!draft.kind) return setError('Choose a document category.');
    if (!draft.id && !draft.file) return setError('Choose a file to upload.');
    if (draft.file && draft.file.size > MAX_BYTES)
      return setError(`The file is ${size(draft.file.size)}; the limit is 2 MB.`);
    const fileCols = draft.file
      ? {
          file_name: draft.file.name,
          mime_type: draft.file.type || null,
          size_bytes: draft.file.size,
          content: await readBytes(draft.file),
          uploaded_by: auth.user?.id ?? null,
        }
      : {};
    const common = {
      kind: draft.kind,
      version_label: draft.version || null,
      status: draft.status as DocumentsRow['status'],
      ...fileCols,
    };
    const opts = {
      onError: (e: Error) => setError(e.message),
      onSuccess: () => {
        setDraft(null);
        toast({
          type: draft.id ? 'update' : 'add',
          title: draft.id ? 'Document updated' : 'Document uploaded',
        });
      },
    };
    const before = draft.id ? docs.data?.find((x) => x.id === draft.id) : undefined;
    const id = draft.id ?? `DOC-${crypto.randomUUID()}`;
    const log = {
      table: 'product_activity' as const,
      rows: logRows([
        {
          action: draft.id ? 'Document updated' : 'Document uploaded',
          field: draft.file?.name ?? before?.file_name ?? '',
          old_value:
            before && before.version_label !== common.version_label
              ? (before.version_label ?? '—')
              : null,
          new_value:
            before && before.version_label !== common.version_label
              ? (common.version_label ?? '—')
              : null,
          ref_table: 'documents',
          ref_id: id,
        },
      ]),
    };
    if (draft.id)
      save.mutate(
        { updates: [{ table: 'documents', rows: [{ id, ...common }] }], upserts: [log] },
        opts,
      );
    else
      save.mutate(
        {
          upserts: [
            {
              table: 'documents',
              rows: [
                { id, company_id: null, owner_table: ownerTable, owner_id: ownerId, ...common },
              ],
            },
            log,
          ],
        },
        opts,
      );
  };

  return (
    <>
      <section className="ak-section">
        <Subhead>
          {title} ({docs.data?.length ?? 0})
        </Subhead>
        <div className="ak-toolrow">
          <div style={{ flex: 1, minWidth: 0 }}>
            <SearchInput value={q} onChange={setQ} placeholder="Search documents" />
          </div>
          <SelectField
            label="Category"
            value={cat}
            onChange={setCat}
            options={[{ value: '', label: 'All categories' }, ...categories]}
          />
          <Button
            variant="primary"
            icon="plus"
            onClick={() => {
              setError(null);
              setDraft({
                kind: categories[0]?.value ?? '',
                version: '',
                status: 'Active',
                file: null,
              });
            }}
          >
            Upload Document
          </Button>
        </div>
        <Table<DocumentsRow>
          bare
          label="Product documents"
          rows={rows}
          empty={docs.isLoading ? 'Loading…' : `No documents for this ${noun} yet.`}
          columns={[
            {
              header: 'Document',
              cell: (d) => (
                <span className="ak-stack">
                  <b>{d.file_name}</b>
                  <span className="ui-muted ak-hint">
                    {[d.version_label, size(d.size_bytes)].filter(Boolean).join(' · ')}
                  </span>
                </span>
              ),
            },
            { header: 'Category', cell: 'kind' },
            {
              header: 'Uploaded',
              cell: (d) => (
                <span className="ak-stack" title={`Last updated ${shortDateTime(d.updated_at)}`}>
                  <span>{shortDateTime(d.created_at)}</span>
                  <span className="ui-muted ak-hint">{userName(d.uploaded_by)}</span>
                </span>
              ),
            },
            { header: 'Status', cell: (d) => <StatusChip status={d.status ?? 'Active'} /> },
            {
              header: '',
              align: 'right',
              width: 170,
              cell: (d) => (
                <span style={{ display: 'inline-flex', gap: 2 }}>
                  <IconButton
                    icon="eye"
                    label={`View ${d.file_name}`}
                    onClick={() => openDoc(d, false)}
                  />
                  <IconButton
                    icon="download"
                    label={`Download ${d.file_name}`}
                    onClick={() => openDoc(d, true)}
                  />
                  <IconButton
                    icon="edit"
                    label={`Update ${d.file_name}`}
                    onClick={() => {
                      setError(null);
                      setDraft({
                        id: d.id,
                        kind: d.kind,
                        version: d.version_label ?? '',
                        status: d.status ?? 'Active',
                        file: null,
                      });
                    }}
                  />
                  <IconButton
                    icon="trash"
                    label={`Delete ${d.file_name}`}
                    onClick={() => {
                      del.reset();
                      setRemoving(d);
                    }}
                  />
                </span>
              ),
            },
          ]}
        />
        <p className="ui-muted ak-hint">PDF, images and office files, up to 2 MB each.</p>
      </section>

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? 'Update document' : 'Upload document'}
        maxWidth={520}
        footer={
          <>
            <Button onClick={() => setDraft(null)}>Cancel</Button>
            <Button variant="primary" disabled={save.isPending} onClick={() => void submit()}>
              {draft?.id ? 'Save' : 'Upload'}
            </Button>
          </>
        }
      >
        {draft && (
          <div className="ak-section">
            <SelectField
              label="Document Category"
              required
              value={draft.kind}
              onChange={(v) => setDraft({ ...draft, kind: v })}
              options={categories}
            />
            <TextField
              label="Version"
              value={draft.version}
              placeholder="e.g. 1.0"
              onChange={(v) => setDraft({ ...draft, version: v })}
            />
            <SelectField
              label="Status"
              value={draft.status}
              onChange={(v) => setDraft({ ...draft, status: v })}
              options={enumOptions('documents', 'status')}
            />
            <FileField
              label={draft.id ? 'Replace file (optional)' : 'File'}
              required={!draft.id}
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.txt,.csv"
              current={draft.file?.name}
              onFiles={(f) => setDraft({ ...draft, file: f[0] ?? null })}
            />
            {error && (
              <Note tone="red" role="alert">
                <b>Not saved.</b> {error}
              </Note>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Delete this document?"
        maxWidth={440}
        footer={
          <>
            <Button onClick={() => setRemoving(null)}>{del.error ? 'Close' : 'Cancel'}</Button>
            {!del.error && (
              <Button
                variant="danger"
                disabled={del.isPending}
                onClick={() =>
                  removing &&
                  del.mutate(
                    {
                      deletes: [{ table: 'documents', keys: [{ id: removing.id }] }],
                      upserts: [
                        {
                          table: 'product_activity',
                          rows: logRows([
                            {
                              action: 'Document deleted',
                              field: removing.file_name,
                              ref_table: 'documents',
                              ref_id: removing.id,
                            },
                          ]),
                        },
                      ],
                    },
                    {
                      onSuccess: () => {
                        setRemoving(null);
                        toast({ type: 'delete', title: 'Document deleted' });
                      },
                    },
                  )
                }
              >
                Delete
              </Button>
            )}
          </>
        }
      >
        {del.error ? (
          <Note tone="red">
            <b>Not deleted.</b> {del.error.message}
          </Note>
        ) : (
          <p style={{ margin: 0 }}>
            {removing?.file_name} will be deleted permanently. To keep it but hide it from use, set
            its status to Archived instead.
          </p>
        )}
      </Modal>
    </>
  );
}
