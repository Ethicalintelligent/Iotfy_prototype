// IT-0055. The popup frame (prototype frame() + slimHead() + addNav() + markNav()): scrim, modal at
// the Live Monitor size, slim header (icon tile, title · name (plate), extra chips, optional playback
// slot), the seven card actions as TABS with the current one active, close button; the body below.
// `PopupShell` (index.tsx) keeps the scrim and modal mounted while the tabs switch: only the header's
// title part and the body change, with a short fade / slide (ppBodyIn, ppHeadIn; popups-frame.css).
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { ScopeAs } from '../../smart-track/kit';
import { Icon } from '../icons';
import { I, IC, IcoDetails, IcoNearby, useTextShadows, type PV } from './kit';
import './popups-frame.css';
import '../rtl.fix.css';
import { gt } from '../locales';
import { pt } from './locales';
import { useFuelMonitoring } from '../../shared/fuelAccess';
// the themed dropdowns' look and Grid's portal for their menus, wherever a popup opens (9 Dec 2026)
import '../dropdown.css';

export type PopupKind =
  | 'details'
  | 'fuel'
  | 'temp'
  | 'live'
  | 'history'
  | 'nearby'
  | 'report'
  | 'immob'
  | 'settings';
// Fuel Details (design of 10 Dec 2026) is the second tab, right after Vehicle details. Labels in English;
// `navText` shows them in the language on screen.
export const NAV: [PopupKind, string][] = [
  ['details', 'Vehicle details'],
  ['fuel', 'Fuel details'],
  ['temp', 'Temperature details'],
  ['live', 'Live monitor'],
  ['history', 'Track history'],
  ['nearby', 'Nearby vehicles'],
  ['report', 'Vehicle report'],
  ['immob', 'Immobilizer'],
  ['settings', 'Settings'],
];
/** A tab's name in the language shown (render time). */
export const navText = (k: PopupKind) => gt('actions.' + k, { defaultValue: NAV.find(([x]) => x === k)?.[1] ?? k });
/** The card action icons (same as the Grid View card buttons; Track History = the history clock). */
export function ActionIcon({ kind, size = 15 }: { kind: PopupKind; size?: number }) {
  if (kind === 'details') return <IcoDetails size={size} tone="dark" />;
  if (kind === 'nearby') return <IcoNearby size={size} tone="dark" />;
  if (kind === 'history') return <I d={IC.history} size={size} />;
  if (kind === 'fuel') return <Icon name="fuel" size={size} />;
  if (kind === 'temp') return <Icon name="temp" size={size} />;
  const name = ({ live: 'live', report: 'report', immob: 'immob', settings: 'settings' } as const)[
    kind
  ];
  return <Icon name={name} size={size} />;
}

/** The scrim class of a tab: Track History is the Live Monitor popup in history mode (pp--live). */
export const scrimKind = (k: PopupKind) => (k === 'history' ? 'live' : k);

interface ShellCtx {
  /** the tab shown (marked in the navigation) */
  tab: PopupKind;
  /** true once the popup switched tab at least once: the new content fades in */
  switched: boolean;
  setLabel: (t: string) => void;
}
const Shell = createContext<ShellCtx | null>(null);

/**
 * The popup container that stays open while the header tabs switch (prototype: the same scrim, modal
 * and header; only the content is replaced). Esc and a click on the scrim close it.
 */
export function PopupShell({
  tab,
  tabKey,
  onClose,
  children,
  bare = false,
}: {
  tab: PopupKind;
  /** IT-0082: no header tabs (Centralized Tracking's pin: only Live or only Track History) */
  bare?: boolean;
  /** changes whenever the content changes (tab or vehicle) */
  tabKey: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const scrim = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState('');
  useTextShadows(scrim);
  // the first content does not animate (the popup's own open animation runs); every later one does
  const first = useRef(tabKey);
  const switched = useRef(false);
  if (first.current !== tabKey) switched.current = true;
  useEscClose(onClose);
  return createPortal(
    <div
      ref={scrim}
      className={`pp-scrim pp--${scrimKind(tab)}${bare ? ' pp--bare' : ''}`}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="pp-modal" role="dialog" aria-modal="true" aria-label={label || undefined}>
        <Shell.Provider value={{ tab, switched: switched.current, setLabel }}>
          {/* 9 Dec 2026: themed dropdown menus open in Grid's portal (dropdown.css: Grid's look, above
              the popup) also when the popup opens on Centralized Tracking or Map View */}
          <ScopeAs scope="st-grid">{children}</ScopeAs>
        </Shell.Provider>
      </div>
    </div>,
    document.body,
  );
}

function useEscClose(onClose: () => void, on = true) {
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // an open confirm box, History Filter or calendar handles Esc itself first; so does any open
      // layer marked [data-pp-esc] (Vehicle Report's filter drawer: calendar, type menu, then drawer)
      if (document.querySelector('.pp-confirm, .pp-scrim [data-pp-esc]')) return;
      // an open themed dropdown menu closes itself first (9 Dec 2026: Esc closes only the menu)
      if (document.querySelector('.td-pop__menu--float, .dft-ddm')) return; // also the Dashboard dropdown's menu (Fuel Details, P-0181)
      // 11 Dec 2026: an open Distance & duration / Alerts side panel (Tracking's) closes itself first
      if (document.querySelector('#st-tracking-portal .td-drawerx')) return;
      // UMAR sheet 09-12-26 (#20 / #25): an open Map layers menu closes itself first (PopupMap)
      if (document.querySelector('.pp-lyr__menu')) return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, on]);
}

export interface FrameProps {
  kind: PopupKind;
  /** the vehicle the popup opened with (its card's actions make the navigation) */
  head: PV;
  /** the vehicle the navigation opens (Nearby / Report can switch vehicle) */
  navV?: PV;
  icon: ReactNode;
  title: string;
  /** shown right after the title (status pill `<span className="pp-hchip">`, chips…) */
  extra?: ReactNode;
  /** a bar in the header between the title and the tabs (Track History playback, Nearby radius) */
  play?: ReactNode;
  /** extra class for the `.pp-hplay` slot (e.g. 'nb-hrad') */
  playClass?: string;
  /** extra class for the header (e.g. 'pp-head--hist' for a header holding a bar) */
  headClass?: string;
  onNav: (kind: PopupKind, v: PV) => void;
  onClose: () => void;
  /**
   * 11 Dec 2026 (Heeba): previous / next vehicle (the Distance & duration / Alerts panels' ‹ ›); the header
   * arrows around the plate were removed the same day (Heeba)
   */
  step?: PopupStep;
  bodyClass?: string;
  bodyStyle?: CSSProperties;
  bodyRef?: Ref<HTMLDivElement>;
  closeStyle?: CSSProperties;
  children: ReactNode;
}

/** The ‹ › vehicle arrows: the previous / next vehicle's label (null: none), and the step itself. */
export interface PopupStep {
  prev: string | null;
  next: string | null;
  go: (dir: -1 | 1) => void;
}

export function Frame(p: FrameProps) {
  const shell = useContext(Shell);
  if (shell) return <FrameInShell {...p} shell={shell} />;
  return <FrameAlone {...p} />;
}

/** Inside PopupShell: header + body only (the scrim and modal belong to the shell). */
function FrameInShell({ shell, ...p }: FrameProps & { shell: ShellCtx }) {
  const { setLabel } = shell;
  useEffect(() => setLabel(p.title), [p.title, setLabel]);
  return <FrameContent {...p} tab={shell.tab} anim={shell.switched} />;
}

/** Without a shell (not used by VehiclePopups): the frame makes its own scrim and modal. */
function FrameAlone(p: FrameProps) {
  const scrim = useRef<HTMLDivElement>(null);
  useTextShadows(scrim);
  useEscClose(p.onClose);
  return createPortal(
    <div
      ref={scrim}
      className={`pp-scrim pp--${scrimKind(p.kind)}`}
      onMouseDown={(e) => e.target === e.currentTarget && p.onClose()}
    >
      <div className="pp-modal" role="dialog" aria-modal="true" aria-label={p.title}>
        <FrameContent {...p} tab={p.kind} anim={false} />
      </div>
    </div>,
    document.body,
  );
}

function FrameContent({
  head,
  navV,
  icon,
  title,
  extra,
  play,
  playClass,
  headClass,
  onNav,
  onClose,
  bodyClass,
  bodyStyle,
  bodyRef,
  closeStyle,
  children,
  tab,
  anim,
}: FrameProps & { tab: PopupKind; anim: boolean }) {
  const v = navV ?? head;
  // Fuel details only for companies with Fuel Monitoring (N005)
  const fuelOn = useFuelMonitoring();
  // the switch animation runs once; the class is dropped when it ends (prototype pp-bin / pp-hin)
  const [bin, setBin] = useState(anim);
  const hin = anim ? ' pp-hin' : '';
  return (
    <>
      <header className={'pp-head' + (headClass ? ' ' + headClass : '')}>
        <span className={'nb-htile' + hin}>{icon}</span>
        <div className={'nb-htitle' + hin}>
          <span className="pp-htxt">{title}</span>{' '}
          <span className="nb-hsub">
            {/* 10 Dec 2026 (Heeba): only the vehicle number, no name / category */}
            · <bdi>{v.plate}</bdi>
          </span>
        </div>
        {extra}
        {play && (
          <div className={'pp-hplay' + (playClass ? ' ' + playClass : '') + hin}>{play}</div>
        )}
        <div className="pp-nav" role="tablist" aria-label={pt('kit.vehicleActions')}>
          {NAV.filter(([k]) => (k !== 'immob' || head.immob) && (k !== 'fuel' || fuelOn)).map(([k]) => {
            const label = navText(k);
            return (
            <button
              key={k}
              type="button"
              role="tab"
              title={label}
              aria-label={label}
              aria-selected={k === tab}
              aria-current={k === tab ? 'true' : undefined}
              data-k={k}
              className={'pp-navb' + (k === 'immob' ? ' is-danger' : '') + (k === tab ? ' on' : '')}
              onClick={() => k !== tab && onNav(k, v)}
            >
              <ActionIcon kind={k} />
            </button>
            );
          })}
        </div>
        <button
          type="button"
          className="pp-x"
          aria-label={pt('kit.close')}
          onClick={onClose}
          style={closeStyle}
        >
          <svg
            viewBox="0 0 24 24"
            width={14}
            height={14}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ display: 'block', flex: 'none' }}
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </header>
      <div
        ref={bodyRef}
        className={'pp-body' + (bin ? ' pp-bin' : '') + (bodyClass ? ' ' + bodyClass : '')}
        style={bodyStyle}
        onAnimationEnd={(e) => e.target === e.currentTarget && setBin(false)}
      >
        {children}
      </div>
    </>
  );
}
