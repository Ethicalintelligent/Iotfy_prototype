// View Ticket pop-up outside the Service Desk (22 Dec 2026, Heeba: "the ticket link opens the ticket right
// here"): the Support Centre's own View Ticket drawer (header, conversation / activity history, details
// panel) and its action pop-ups (resolve, reopen, change status, visit, edit, delete), built from the same
// components as tickets/Screen.tsx, so the Alerts page shows exactly the Service Desk's pop-up.
// Keep it in step with Screen.tsx's `details()` and drawer when either changes.
import { useEffect, useState } from 'react';
import { useT } from '@iotify/ui';
import { ScopeAs } from '../smart-track/kit';
import { TkIcon } from './icons';
import { DeleteConfirm, Portal, VisitDialog } from './dialogs';
import { ActionConfirm } from './ActionDialog';
import { sentence, shortId } from './format';
import type { Ticket, TicketAction, TicketData } from './useTicketData';
import { EditDrawer } from './EditDrawer';
import { TicketDrawer } from './TicketDrawer';
import { Chat, Info, LastEdited, StatusMenu, ViewTicketMeta } from './Conversation';
import { ActivityHistory } from './Activity';
import { TicketVehiclePopup } from './VehiclePopup';
import { RIcon, StatusPill } from './ref-ui';
import { NS } from './locales';
import './tickets.css';
import './tickets.fix.css';
import './ref.css';
import './support.css';

type Dialog =
  | { kind: 'form'; preset?: Parameters<typeof TicketDrawer>[0]['preset'] }
  | { kind: 'edit'; ticket: Ticket }
  | { kind: 'note'; ticket: Ticket; note: 'resolve' | 'reopen' }
  | { kind: 'status'; ticket: Ticket; status: string }
  | { kind: 'visit'; ticket: Ticket; reschedule: boolean }
  | { kind: 'delete'; ticket: Ticket };

export function TicketViewPopup({
  companyId,
  data,
  apply,
  ticketId,
  onClose,
}: {
  companyId: string;
  data: TicketData;
  apply: (a: TicketAction) => Promise<unknown>;
  ticketId: string;
  onClose: () => void;
}) {
  const t = useT(NS);
  const [dialog, setDialog] = useState<Dialog>(null as unknown as Dialog);
  const [vehiclePopup, setVehiclePopup] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; error: boolean; n: number } | null>(null);
  const toast = (text: string, error = false) => setToastMsg((p) => ({ text, error, n: (p?.n ?? 0) + 1 }));
  const closeDialog = () => setDialog(null as unknown as Dialog);
  const tk = data.tickets.find((x) => x.id === ticketId) ?? null;

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), toastMsg.error ? 6000 : 2800);
    return () => clearTimeout(timer);
  }, [toastMsg]);
  // opening the ticket marks its history read, as in the Service Desk
  useEffect(() => {
    if (!data.readOnly) apply({ kind: 'read', id: ticketId }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketId]);
  // Esc closes the pop-up unless a dialog, menu or the vehicle pop-up is on top (Screen.tsx's rule)
  useEffect(() => {
    if (dialog || vehiclePopup) return;
    const since = performance.now();
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.timeStamp < since) return;
      if (document.querySelector('.st-tickets [role="listbox"], .st-tickets [role="menu"]')) return;
      if (document.querySelectorAll('.st-tickets [role="dialog"]').length > 1) return;
      onClose();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [dialog, vehiclePopup, onClose]);
  // the ticket was deleted while open
  useEffect(() => {
    if (!tk && !data.loading) onClose();
  }, [tk, data.loading, onClose]);
  if (!tk) return null;

  return (
    <ScopeAs scope="st-tickets">
      <Portal>
        <div className="tr-drawer__scrim tr-tkdrawer__scrim" onClick={onClose} />
        <div className="tr-drawer tr-tkdrawer" role="dialog" aria-modal="true" aria-label={t('drawerView.title', { id: shortId(tk.id) })}>
          <div className="tr-drawer__head tr-tkdrawer__head">
            <span className="tr-drawer__icon">
              <RIcon name="tag" size={17} />
            </span>
            <div className="tr-tkdrawer__titles">
              <div className="tr-drawer__title">{t('drawerView.heading')}</div>
              <ViewTicketMeta ticket={tk} />
            </div>
            <div className="tr-tkdrawer__meta">
              <LastEdited t={tk} data={data} />
              {tk.demo && (
                <span className="tr-demo tr-tkdemo" title={t('common.demoTitle')}>
                  {t('mail.demo')}
                </span>
              )}
            </div>
            <button type="button" className="tr-x" title={t('common.close')} aria-label={t('common.close')} onClick={onClose}>
              <RIcon name="x" size={14} />
            </button>
          </div>
          <div className="tr tr--drawer">
            <div className="tr-cols tr-cols--drawer">
              <Chat
                key={tk.id}
                activity={
                  <ActivityHistory
                    data={data}
                    ticket={tk}
                    apply={apply as never}
                    toast={toast}
                    headTools={
                      <>
                        <StatusPill status={tk.status} small />
                        <StatusMenu
                          ticket={tk}
                          onResolve={(x) => setDialog({ kind: 'note', ticket: x, note: 'resolve' })}
                          onVisit={(x, reschedule) => setDialog({ kind: 'visit', ticket: x, reschedule })}
                          onStatus={(x, status) => setDialog({ kind: 'status', ticket: x, status })}
                        />
                      </>
                    }
                  />
                }
                data={data}
                ticket={tk}
                apply={apply as never}
                toast={toast}
                onReopen={(x) => setDialog({ kind: 'note', ticket: x, note: 'reopen' })}
                onStatus={(x, status) => setDialog({ kind: 'status', ticket: x, status })}
                onFollowUp={(x) =>
                  setDialog({
                    kind: 'form',
                    preset: {
                      subject: t('followUp.subject', { subject: x.subject }).slice(0, 120),
                      asset_id: x.asset_id ?? '',
                      category: x.category,
                      priority: x.priority ?? 'Medium',
                      description: t('followUp.description', { id: shortId(x.id) }),
                    },
                  })
                }
              />
              <Info
                data={data}
                ticket={tk}
                apply={apply as never}
                toast={toast}
                onResolve={(x) => setDialog({ kind: 'note', ticket: x, note: 'resolve' })}
                onStatus={(x, status) => setDialog({ kind: 'status', ticket: x, status })}
                onVisit={(x, reschedule) => setDialog({ kind: 'visit', ticket: x, reschedule })}
                onEdit={(x) => setDialog({ kind: 'edit', ticket: x })}
                onDelete={(x) => setDialog({ kind: 'delete', ticket: x })}
                onVehicle={setVehiclePopup}
                showDescription
              />
            </div>
          </div>
        </div>
      </Portal>

      {vehiclePopup && <TicketVehiclePopup companyId={companyId} vehicleId={vehiclePopup} onClose={() => setVehiclePopup(null)} />}
      {dialog?.kind === 'form' && (
        <TicketDrawer
          data={data}
          preset={dialog.preset}
          apply={apply as never}
          toast={toast}
          onClose={closeDialog}
          onCreated={(id) => {
            closeDialog();
            toast(t('toast.created', { id: shortId(id) }));
          }}
        />
      )}
      {dialog?.kind === 'edit' && (
        <EditDrawer data={data} ticket={data.tickets.find((x) => x.id === dialog.ticket.id) ?? dialog.ticket} apply={apply as never} toast={toast} onClose={closeDialog} />
      )}
      {dialog?.kind === 'note' && (
        <ActionConfirm
          title={t(dialog.note === 'resolve' ? 'note.resolveTitle' : 'note.reopenTitle', { id: shortId(dialog.ticket.id) })}
          icon={dialog.note === 'resolve' ? 'done' : 'reopen'}
          text={t(dialog.note === 'resolve' ? 'axn.resolveText' : 'axn.reopenText')}
          changes={[{ field: t('axn.status'), from: sentence(dialog.ticket.status ?? 'Open'), to: sentence(dialog.note === 'resolve' ? 'Resolved' : 'Open') }]}
          comment={{
            required: true,
            label: t(dialog.note === 'resolve' ? 'note.resolveQ' : 'note.reopenQ'),
            placeholder: t(dialog.note === 'resolve' ? 'note.resolvePh' : 'note.reopenPh'),
            need: t(dialog.note === 'resolve' ? 'note.resolveNeed' : 'note.reopenNeed'),
          }}
          confirmLabel={t(dialog.note === 'resolve' ? 'note.resolve' : 'note.reopen')}
          onClose={closeDialog}
          onConfirm={(text, extra) =>
            apply(
              dialog.note === 'resolve'
                ? { kind: 'status', id: dialog.ticket.id, status: 'Resolved', resolution: text, extra: { files: extra.files } }
                : { kind: 'reopen', id: dialog.ticket.id, reason: text, extra: { files: extra.files } },
            ).then(() => {
              closeDialog();
              toast(t(dialog.note === 'resolve' ? 'toast.resolved' : 'toast.reopened', { id: shortId(dialog.ticket.id) }));
            })
          }
        />
      )}
      {dialog?.kind === 'status' && (
        <ActionConfirm
          title={t('axn.statusTitle', { id: shortId(dialog.ticket.id) })}
          icon="progress"
          text={t('axn.statusText')}
          changes={[{ field: t('axn.status'), from: sentence(dialog.ticket.status ?? 'Open'), to: sentence(dialog.status) }]}
          onClose={closeDialog}
          onConfirm={(_text, extra) =>
            apply({ kind: 'status', id: dialog.ticket.id, status: dialog.status as never, extra }).then(() => {
              closeDialog();
              toast(
                dialog.status === 'Closed'
                  ? t('toast.nowClosed', { id: shortId(dialog.ticket.id) })
                  : t('toast.nowStatus', { id: shortId(dialog.ticket.id), status: sentence(dialog.status, true) }),
              );
            })
          }
        />
      )}
      {dialog?.kind === 'visit' && (
        <VisitDialog
          ticket={dialog.ticket}
          reschedule={dialog.reschedule}
          apply={apply as never}
          onClose={closeDialog}
          onDone={() => {
            closeDialog();
            toast(t(dialog.reschedule ? 'toast.visitMoved' : 'toast.visitBooked', { id: shortId(dialog.ticket.id) }));
          }}
        />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteConfirm
          ticket={dialog.ticket}
          apply={apply as never}
          onClose={closeDialog}
          onDone={() => {
            closeDialog();
            onClose();
          }}
        />
      )}
      {toastMsg && (
        <Portal>
          <div className="td-toast" role={toastMsg.error ? 'alert' : 'status'} key={toastMsg.n}>
            <TkIcon name={toastMsg.error ? 'warn' : 'done'} size={18} />
            <span>{toastMsg.text}</span>
          </div>
        </Portal>
      )}
    </ScopeAs>
  );
}
