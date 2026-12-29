// IT-0055. Grid View vehicle card popups (Heeba's approved prototype IT-0055): the seven card actions
// open these popups on the Grid View page instead of other pages. The popup header icons are tabs:
// switching keeps the same popup container (PopupShell) and vehicle, only the content changes.
// Vehicle name, plate, status, operator, odometer, location and picture come from the Grid View's
// vehicles (Neon + the page's demo activity); alerts, trips, report figures, distances, commands and
// sensors are seeded demo data.
//
// Opening: onOpen({ kind, id }) with kind one of PopupKind (details, live, history, nearby, report,
// immob, settings; 'fuel' = Fuel Details, design of 10 Dec 2026). { kind: 'live', mode: 'history' } still opens Track History (older callers).
import 'leaflet/dist/leaflet.css';
import './popups.css';
import '../../dash/dash.css';
import '../../dash/dash.fix.css';
import { useCallback, useMemo } from 'react';
import type { GridVehicle } from '../model';
import { DetailsPopup } from './Details';
import { FuelDetailsPopup } from './FuelDetails';
import { PopupShell, type PopupKind, type PopupStep } from './Frame';
import { ImmobPopup } from './Immob';
import { LivePopup, type LiveMode } from './Live';
import { NearbyPopup } from './Nearby';
import { ReportPopup } from './Report';
import { SettingsPopup } from './Settings';
import { ToastHost, toPV, type PV } from './kit';
import { useFuelMonitoring } from '../../shared/fuelAccess';
import { ALERTS_OPEN_KEY, AlertFencesContext, ViewAlertsContext, type AlertsRequest } from './viewAlerts';

const EMPTY: string[] = [];

export type { PopupKind } from './Frame';
export { NAV as POPUP_ACTIONS, ActionIcon as PopupActionIcon } from './Frame';
export interface OpenPopup {
  kind: PopupKind;
  id: string;
  /** @deprecated use kind 'history'; kept so { kind: 'live', mode: 'history' } still works */
  mode?: LiveMode;
  /** IT-0077: Track History opens on this day (yyyy-mm-dd; Centralized Tracking's selected date) */
  day?: string;
  /**
   * 10 Dec 2026 (Heeba): opened from a Centralized Tracking mini map: its header figures (distance, running
   * time) go into the popup header with the speed, and the map has no figure chips (feels like the mini map, expanded)
   */
  figures?: { distance: string; running: string };
  /** 10 Dec 2026: the mini map filter's Vehicle Status choices (which count chips the map shows) */
  statuses?: string[];
  /** 11 Dec 2026: Centralized Tracking's map key the popup was opened from (Split: id|day) */
  key?: string;
}

/** The tab an OpenPopup shows ('live' + mode 'history' = 'history'). */
const tabOf = (o: OpenPopup): PopupKind =>
  o.kind === 'live' && o.mode === 'history' ? 'history' : o.kind;

export function VehiclePopups({
  open,
  vehicles,
  fleet,
  onOpen,
  onClose,
  bare = false,
  step,
  onNavigate,
  fences,
}: {
  open: OpenPopup | null;
  /** Grid View's page switch: the Alerts card's "View all" opens the Alerts page (29 Dec 2026) */
  onNavigate?: (key: string) => void;
  /** IT-0082: only the opened view, without the header tabs (Centralized Tracking's pin) */
  bare?: boolean;
  /** the vehicles the popups can switch between (the Grid View's list) */
  vehicles: GridVehicle[];
  /**
   * every vehicle of the company, whatever Grid View's search, filter or status: Nearby looks among all of them
   * (bug sheet 4 Dec 2026, #8: with a search or filter only the listed vehicles were candidates, so it showed 0)
   */
  fleet: GridVehicle[];
  onOpen: (o: OpenPopup) => void;
  onClose: () => void;
  /** 11 Dec 2026: previous / next vehicle in Track History (Centralized Tracking) */
  step?: PopupStep;
  /** the company's geofence names (the Alerts page's alert texts, 29 Dec 2026) */
  fences?: string[];
}) {
  // Fuel Details only for companies with Fuel Monitoring (N005); otherwise it opens Vehicle details
  const fuelOn = useFuelMonitoring();
  const all = useMemo(() => vehicles.map(toPV), [vehicles]);
  const everyone = useMemo(() => fleet.map(toPV), [fleet]);
  const nav = useCallback(
    (kind: PopupKind, v: PV, mode?: LiveMode) =>
      onOpen({ kind: kind === 'live' && mode === 'history' ? 'history' : kind, id: v.id }),
    [onOpen],
  );
  const viewAlerts = useCallback(
    (req: AlertsRequest) => {
      try {
        sessionStorage.setItem(ALERTS_OPEN_KEY, JSON.stringify(req));
      } catch {
        /* storage blocked: Alerts opens without the vehicle filter */
      }
      onClose();
      onNavigate?.('alerts');
    },
    [onClose, onNavigate],
  );
  if (!open) return null;
  const v = all.find((x) => x.id === open.id) ?? everyone.find((x) => x.id === open.id);
  if (!v) return null;
  const asked = tabOf(open);
  const tab: PopupKind = asked === 'fuel' && !fuelOn ? 'details' : asked;
  // the day too: Centralized Tracking's Split steps between days of the same vehicle
  const key = tab + ':' + v.id + (open.day ? ':' + open.day : '');
  let popup;
  switch (tab) {
    case 'details':
      popup = <DetailsPopup key={key} v={v} onNav={nav} onClose={onClose} />;
      break;
    case 'fuel':
      popup = <FuelDetailsPopup key={key} v={v} onNav={nav} onClose={onClose} />;
      break;
    case 'live':
    case 'history':
      popup = <LivePopup key={key} v={v} mode={tab} day={open.day} figures={open.figures} statuses={open.statuses} step={step} onNav={nav} onClose={onClose} />;
      break;
    case 'nearby':
      popup = <NearbyPopup key={key} v={v} all={everyone} onNav={nav} onClose={onClose} />;
      break;
    case 'report':
      popup = <ReportPopup key={key} v={v} all={all} onNav={nav} onClose={onClose} />;
      break;
    case 'immob':
      popup = <ImmobPopup key={key} v={v} onNav={nav} onClose={onClose} />;
      break;
    case 'settings':
      popup = <SettingsPopup key={key} v={v} onNav={nav} onClose={onClose} />;
      break;
  }
  return (
    <ViewAlertsContext.Provider value={onNavigate ? viewAlerts : null}>
      <AlertFencesContext.Provider value={fences ?? EMPTY}>
      <ToastHost>
        <PopupShell tab={tab} tabKey={key} onClose={onClose} bare={bare}>
          {popup}
        </PopupShell>
      </ToastHost>
      </AlertFencesContext.Provider>
    </ViewAlertsContext.Provider>
  );
}
