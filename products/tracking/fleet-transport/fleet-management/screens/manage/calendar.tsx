// Planning & Scheduling › Service Calendar: the service plans on a month calendar (due date; done
// jobs on the day they were done) beside the list of overdue, due and upcoming jobs. A job opens
// its Service Plan form; "Mark Done" opens it as Completed today, and saving records the cost in
// Maintenance Expense (source.ts). Built from the Manage kit's own parts (page frame, picker,
// buttons, pills, form drawer, toast) so it matches the other Manage screens.
import { useMemo, useState, type ReactNode } from 'react';
import type { ManageKit, ModuleDef, ModuleSource } from '../../../gps-vehicle-tracking';
import { MONTHS, TONES, daysBetween, money, showDate, todayIso } from './format';
import type { FleetRecords } from './source';
import { refOf } from './source';
import './calendar.css';

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const str = (v: unknown) => (v == null ? '' : String(v));

interface Job {
  key: string;
  planId: string;
  date: string;
  status: string;
  vehicle: string;
  task: string;
  type: string;
  cost: string;
  workshop: string;
}

export function makeCalendar(kit: ManageKit, modules: ModuleDef[]) {
  const { Icon, ModuleForm, ViewOnly, Pill, Toast } = kit;
  const iso = (y: number, m: number, d: number) =>
    `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  return function ServiceCalendar({
    rec,
    source,
    picker,
  }: {
    rec: FleetRecords;
    source: ModuleSource & { markDone: (id: string | null) => void };
    picker: ReactNode;
  }) {
    const today = todayIso();
    const [month, setMonth] = useState(() => ({ y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 }));
    const [form, setForm] = useState<{ id: string | null } | null>(null);
    const [toast, setToast] = useState<string | null>(null);
    const canEdit = source.canEdit('preventive');
    const plans = source.rows('preventive').rows;

    const jobs = useMemo<Job[]>(() => {
      const veh = new Map(rec.vehicles.map((v) => [v.id, v.label]));
      const done = rec.rows.maintenance.filter((x) => x.plan_id);
      const doneFor = new Set(done.map((x) => str(x.plan_id)));
      const out: Job[] = [];
      for (const p of plans) {
        if (p.status === 'Completed' && doneFor.has(p.id)) continue;
        const date = str(p.status === 'Completed' ? p.last_service_date : p.next_due_date);
        if (!date) continue;
        out.push({
          key: `p-${p.id}`,
          planId: p.id,
          date,
          status: str(p.status),
          vehicle: str(p.vehicle),
          task: str(p.service_task),
          type: str(p.plan_type),
          cost: str(p.status === 'Completed' ? p.actual_cost : p.estimated_cost),
          workshop: str(p.workshop),
        });
      }
      for (const x of done) {
        const plan = plans.find((p) => p.id === str(x.plan_id));
        out.push({
          key: `m-${str(x.id)}`,
          planId: str(x.plan_id),
          date: str(x.service_date),
          status: 'Completed',
          vehicle: veh.get(str(x.asset_id)) ?? str(x.asset_id),
          task: str(plan?.service_task ?? x.maintenance_type),
          type: str(plan?.plan_type ?? 'Service'),
          cost: money(x.total_amount),
          workshop: str(x.workshop),
        });
      }
      return out.sort((a, b) => a.date.localeCompare(b.date));
    }, [plans, rec]);

    const pending = jobs.filter((j) => j.status !== 'Completed');
    const count = (s: string) => pending.filter((j) => j.status === s).length;
    const soon = pending.filter((j) => daysBetween(today, j.date) <= 60);

    // Month grid: Monday-first weeks covering the month.
    const first = new Date(Date.UTC(month.y, month.m, 1));
    const lead = (first.getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(month.y, month.m + 1, 0)).getUTCDate();
    const cells: (string | null)[] = [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: days }, (_, i) => iso(month.y, month.m, i + 1)),
    ];
    while (cells.length % 7) cells.push(null);
    const byDay = new Map<string, Job[]>();
    jobs.forEach((j) => byDay.set(j.date, [...(byDay.get(j.date) ?? []), j]));
    const shift = (n: number) =>
      setMonth(({ y, m }) => {
        const t = m + n;
        return { y: y + Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
      });
    const flash = (t: string) => {
      setToast(t);
      setTimeout(() => setToast((x) => (x === t ? null : x)), 3500);
    };
    const open = (planId: string | null) => {
      source.markDone(null);
      setForm({ id: planId });
    };
    const close = () => {
      source.markDone(null);
      setForm(null);
    };
    const markDone = (planId: string) => {
      source.markDone(planId);
      setForm({ id: planId });
    };
    const chip = (j: Job) => (
      <button
        key={j.key}
        type="button"
        className={`fm-cal__job fm-cal__job--${TONES[j.status] ?? 'gray'}`}
        title={`${j.vehicle} · ${j.task} · ${j.status}`}
        onClick={() => open(j.planId)}
      >
        {j.vehicle.split(' · ')[0]} · {j.task}
      </button>
    );

    return (
      <div className="td-manage fm-cal">
        <div className="td-manage__bar">
          {picker}
          <div className="fm-cal__counts">
            <Pill tone="red">Overdue {count('Overdue')}</Pill>
            <Pill tone="amber">Due {count('Due')}</Pill>
            <Pill tone="blue">Upcoming {count('Upcoming')}</Pill>
          </div>
          {canEdit && (
            <button
              type="button"
              className="td-btn td-btn--glow td-manage__add"
              onClick={() => open(null)}
            >
              <Icon name="Plus" size={17} />
              Add Service Plan
            </button>
          )}
        </div>
        <div className="fm-cal__body">
          <section className="fm-cal__month">
            <header className="fm-cal__head">
              <button type="button" className="td-manage__icon" aria-label="Previous month" onClick={() => shift(-1)}>
                <Icon name="ChevronLeft" size={17} />
              </button>
              <strong className="fm-cal__title">
                {MONTHS[month.m]} {month.y}
              </strong>
              <button type="button" className="td-manage__icon" aria-label="Next month" onClick={() => shift(1)}>
                <Icon name="ChevronRight" size={17} />
              </button>
              <button
                type="button"
                className="fm-cal__today"
                onClick={() => setMonth({ y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 })}
              >
                Today
              </button>
              <span className="fm-cal__legend">
                {['Overdue', 'Due', 'Upcoming', 'Completed'].map((s) => (
                  <span key={s} className={`fm-cal__dot fm-cal__dot--${TONES[s]}`}>
                    {s}
                  </span>
                ))}
              </span>
            </header>
            <div className="fm-cal__grid">
              {WEEK.map((d) => (
                <div key={d} className="fm-cal__wd">
                  {d}
                </div>
              ))}
              {cells.map((d, i) => {
                const list = d ? (byDay.get(d) ?? []) : [];
                return (
                  <div
                    key={d ?? `x${i}`}
                    className={`fm-cal__day${d ? '' : ' is-empty'}${d === today ? ' is-today' : ''}`}
                  >
                    {d && <span className="fm-cal__num">{Number(d.slice(8))}</span>}
                    {list.slice(0, 3).map(chip)}
                    {list.length > 3 && (
                      <span className="fm-cal__more" title={list.map((j) => `${j.vehicle} · ${j.task}`).join('\n')}>
                        +{list.length - 3} more
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
          <aside className="fm-cal__side">
            <div className="fm-cal__side-title">
              <Icon name="CalendarClock" size={16} />
              Due in the next 60 days and overdue
            </div>
            <div className="fm-cal__list">
              {soon.length === 0 && <p className="fm-cal__none">No jobs due. Add a service plan to see it here.</p>}
              {soon.map((j) => (
                <div key={j.key} className="fm-cal__item">
                  <div className="fm-cal__item-top">
                    <strong>{j.vehicle.split(' · ')[0]}</strong>
                    <Pill tone={TONES[j.status] ?? 'gray'}>{j.status}</Pill>
                  </div>
                  <div className="fm-cal__item-task">
                    {j.task} <span>· {j.type}</span>
                  </div>
                  <div className="fm-cal__item-meta">
                    {showDate(j.date)} · {refOf(j.planId)}
                    {j.workshop && ` · ${j.workshop}`}
                    {j.cost && ` · Est. ₹${j.cost}`}
                  </div>
                  <div className="fm-cal__item-actions">
                    <button type="button" className="fm-cal__link" onClick={() => open(j.planId)}>
                      Open
                    </button>
                    {canEdit && (
                      <button type="button" className="fm-cal__done" onClick={() => markDone(j.planId)}>
                        <Icon name="Check" size={14} />
                        Mark Done
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
        {form && (
          <ViewOnly title={canEdit ? null : 'View Service Plan'}>
            <ModuleForm
              key={`cal:${form.id}`}
              modules={modules}
              module="preventive"
              id={form.id}
              source={source}
              readOnly={!canEdit}
              onClose={close}
              onSaved={(_, added) => {
                close();
                flash(`Service Plan ${added ? 'Added' : 'Updated'} Successfully`);
              }}
            />
          </ViewOnly>
        )}
        {toast && <Toast>{toast}</Toast>}
      </div>
    );
  };
}

