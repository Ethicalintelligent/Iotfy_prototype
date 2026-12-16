import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS as S,
  autoCloses,
  can,
  demoAlerts,
  groupScope,
  nextStatuses,
  notificationsFor,
  report,
  waitOnMove,
  type TicketLike,
} from './tickets';

const NOW = Date.parse('2026-11-24T12:00:00Z');
const ago = (h: number) => new Date(NOW - h * 3600_000).toISOString();
const t = (o: Partial<TicketLike> = {}): TicketLike => ({
  id: 'T1',
  priority: 'High',
  status: 'Open',
  created_at: ago(1),
  ...o,
});

describe('workflow', () => {
  it('lets the support team move a ticket, not to closed before resolved', () => {
    expect(nextStatuses('agent', 'Open')).toEqual([
      'In Progress',
      'Awaiting Response',
      'On Hold',
      'Visit Scheduled',
      'Resolved',
    ]);
    expect(nextStatuses('agent', 'Visit Scheduled')).not.toContain('Visit Scheduled');
    expect(nextStatuses('agent', 'Resolved')).toEqual(['Closed']);
    expect(nextStatuses('agent', 'Closed')).toEqual([]);
  });
  it('gives each role its actions', () => {
    expect(can('agent', 'delete', t())).toBe(true);
    expect(can('agent', 'reopen', t({ status: 'Closed' }))).toBe(true);
    expect(can('agent', 'reopen', t())).toBe(false);
    expect(can('viewer', 'comment', t())).toBe(false);
  });
});

describe('auto-close', () => {
  it('closes resolved tickets after the set number of days', () => {
    const old = t({ status: 'Resolved', resolved_at: ago(24 * 8) });
    expect(autoCloses([old, t({ status: 'Resolved', resolved_at: ago(1) })], S, NOW)).toEqual([
      'T1',
    ]);
    expect(autoCloses([old], { ...S, auto_close_days: 0 }, NOW)).toEqual([]);
  });
  it('keeps when a ticket started waiting for the customer or a visit', () => {
    const waiting = t({ status: 'Awaiting Response', sla_paused_at: ago(18) });
    expect(waitOnMove(t(), 'Awaiting Response', ago(0))).toEqual({ sla_paused_at: ago(0) });
    expect(waitOnMove(waiting, 'Visit Scheduled', ago(0))).toEqual({});
    expect(waitOnMove(waiting, 'In Progress', ago(0))).toEqual({ sla_paused_at: null });
    expect(waitOnMove(t(), 'In Progress', ago(0))).toEqual({});
  });
  it('closes tickets awaiting a reply after the auto-close days', () => {
    const silent = t({ status: 'Awaiting Response', sla_paused_at: ago(24 * 8) });
    expect(autoCloses([silent, t({ status: 'Awaiting Response', sla_paused_at: ago(2) })], S, NOW)).toEqual(['T1']);
  });
});

describe('group scope', () => {
  const groups = [
    { id: 'G1', name: 'North fleet', parent_id: null },
    { id: 'G2', name: 'North depot', parent_id: 'G1' },
    { id: 'G3', name: 'South fleet', parent_id: null },
  ];
  it('includes sub-groups', () => {
    expect([...groupScope(groups, 'North fleet')!]).toEqual(['North fleet', 'North depot']);
    expect(groupScope(groups, null)).toBeNull();
  });
});

describe('alerts, notifications and report', () => {
  it('makes one demo alert per vehicle with a category and priority', () => {
    const a = demoAlerts(
      [
        { id: 'V1', plate: 'KSA 1' },
        { id: 'V2', plate: 'KSA 2' },
      ],
      NOW,
    );
    expect(a.map((x) => [x.type, x.category, x.priority])).toEqual([
      ['Device Offline', 'Device Offline', 'Critical'],
      ['SOS', 'Hardware Fault', 'Critical'],
    ]);
  });
  it('notifies about others’ activity since last seen', () => {
    const ev = (id: string, author: string, h: number) => ({
      id,
      ticket_id: 'T1',
      kind: 'Comment',
      author,
      body: '',
      created_at: ago(h),
    });
    const n = notificationsFor(
      [ev('1', 'Me', 0.1), ev('2', 'Other', 0.2), ev('3', 'Other', 5)],
      [t()],
      'Me',
      ago(1),
    );
    expect(n.map((e) => e.id)).toEqual(['2']);
  });
  it('reports resolution time and breakdowns', () => {
    const r = report(
      [
        t({ id: 'A', created_at: ago(10), resolved_at: ago(6), status: 'Resolved' }),
        t({ id: 'B', created_at: ago(10) }),
        t({ id: 'C', source: 'Alert', reopen_count: 1 }),
      ],
    );
    expect(r).toMatchObject({
      total: 3,
      open: 2,
      resolved: 1,
      avgResolutionH: 4,
      reopened: 1,
      fromAlerts: 1,
    });
    expect(r.byStatus[0]).toEqual(['Open', 2]);
  });
});
