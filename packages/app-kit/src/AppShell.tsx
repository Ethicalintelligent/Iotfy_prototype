// AppShell: rail (56 px, opens on hover), one thin title row (title, ⓘ, breadcrumb), top-right
// tools (wide search with Ctrl+K, notifications with badge, avatar menu), support banner, page.
// Editing: EditBar reminder and the leave guard (Save / Discard / Stay) for every navigation.
import { useState, type ReactNode } from 'react';
import {
  Dot,
  EmptyState,
  IconButton,
  PageHeader,
  Popover,
  PopoverHeader,
  PopoverItem,
  Rail,
  RailButton,
  HeaderSearch,
  ShellFrame,
  Chip,
  type IconName,
  type RailSection,
  type SearchResult,
  useT,
} from '@iotify/ui';
import { EditSessionProvider, useLeaveGuard } from './edit';
import { HeaderSlotTarget } from './header-slot';
import { DetailTitleProvider, useCurrentDetailTitle } from './detail-title';
import './app-kit.css';

export interface ShellNotification {
  id: string;
  title: string;
  subtitle?: string;
  tone?: 'red' | 'amber' | 'blue' | 'green' | 'grey';
  onClick?: () => void;
}

export interface AppShellProps {
  /** Shown beside the logo when the rail opens. */
  brandName: string;
  subtitle?: string;
  logoText?: string;
  logoColor?: string | null;
  logoUrl?: string | null;
  sections: RailSection[];
  active: string;
  onSelect: (key: string) => void;
  /** Rail look (see `Rail` `look`); default unchanged. */
  railLook?: 'default' | 'grouped';
  /** Support card at the bottom of the open rail (see `Rail` `support`). */
  railSupport?: { title: string; subtitle: string; action: string; onAction: () => void };
  /** Extra rail buttons at the bottom. */
  railFooter?: { icon: IconName; label: string; onClick: () => void }[];
  title: ReactNode;
  description?: ReactNode;
  back?: { label: string; onClick: () => void };
  meta?: ReactNode;
  /** The avatar menu (UserMenu from @iotify/auth). */
  userMenu?: ReactNode;
  /** Extra header tools before the avatar. */
  tools?: ReactNode;
  /** Language switcher (LanguageSwitch), shown before the bell. Omit where languages are not offered. */
  languageSwitch?: ReactNode;
  /** Light / dark theme button (ThemeSwitch), shown after the language switch. Omit to hide it. */
  themeSwitch?: ReactNode;
  /** Bell menu. Omit to hide the bell. */
  notifications?: ShellNotification[];
  /** Search results beyond the menu pages (assets, products…). */
  search?: (query: string) => SearchResult[];
  /** Header search placeholder naming what it finds (default: the shell's "Search…"). */
  searchPlaceholder?: string;
  /** Shown above the header (support session banner). */
  banner?: ReactNode;
  children: ReactNode;
}

export function AppShell(p: AppShellProps) {
  return (
    <EditSessionProvider>
      <DetailTitleProvider>
        <Shell {...p} />
      </DetailTitleProvider>
    </EditSessionProvider>
  );
}

function Shell(p: AppShellProps) {
  const guard = useLeaveGuard();
  const t = useT('shell');
  const [mobile, setMobile] = useState(false);
  const [menu, setMenu] = useState<'notif' | null>(null);
  const [q, setQ] = useState('');
  const go = (key: string) => guard(() => p.onSelect(key));
  // A detail page names its record: "← Companies › Sample Company A".
  const detail = useCurrentDetailTitle();
  const back =
    p.back ??
    (detail ? { label: String(p.title), onClick: () => p.onSelect(p.active) } : undefined);
  const title = detail ?? p.title;

  const pages: SearchResult[] = p.sections.flatMap((s) =>
    s.items.map((it) => ({
      id: 'page:' + it.key,
      title: it.label,
      subtitle: t('search.pageIn', { heading: s.heading }),
      icon: it.icon,
      onSelect: () => go(it.key),
    })),
  );
  const ql = q.trim().toLowerCase();
  const results = ql
    ? [
        ...pages.filter((r) => `${r.title} ${r.subtitle}`.toLowerCase().includes(ql)),
        ...(p.search?.(ql) ?? []),
      ]
        .map((r) => ({ ...r, onSelect: () => guard(r.onSelect) }))
        .slice(0, 10)
    : [];
  const notes = p.notifications;

  return (
    <ShellFrame
      mobileTitle={p.title}
      onMobileMenu={() => setMobile(true)}
      rail={
        <Rail
          brand={p.brandName}
          subtitle={p.subtitle}
          logoText={p.logoText}
          logoColor={p.logoColor}
          logoUrl={p.logoUrl}
          sections={p.sections}
          active={p.active}
          onSelect={go}
          mobileOpen={mobile}
          onMobileClose={() => setMobile(false)}
          look={p.railLook}
          support={p.railSupport}
          footer={p.railFooter?.map((b) => (
            <RailButton
              key={b.label}
              icon={b.icon}
              label={b.label}
              onClick={() => guard(b.onClick)}
            />
          ))}
        />
      }
    >
      {p.banner}
      <PageHeader
        title={title}
        description={p.description}
        back={back && { label: back.label, onClick: () => guard(back.onClick) }}
        meta={p.meta}
        lead={<HeaderSlotTarget side="left" />}
        tools={
          <>
            <HeaderSearch query={q} onQueryChange={setQ} results={results} placeholder={p.searchPlaceholder} />
            <HeaderSlotTarget side="right" />
            {p.tools}
            {p.languageSwitch}
            {p.themeSwitch}
            {notes && (
              <IconButton
                icon="bell"
                // 28 Dec 2026 (Heeba): the same round outlined button as the language and light / dark buttons
                className="ui-hdrbell"
                label={t('notifications.title')}
                badge={notes.length}
                active={menu === 'notif'}
                onClick={() => setMenu(menu === 'notif' ? null : 'notif')}
              />
            )}
            {p.userMenu}
          </>
        }
      />
      {p.children}
      <Popover open={menu === 'notif'} onClose={() => setMenu(null)} label={t('notifications.title')}>
        <PopoverHeader label={t('notifications.title')}>
          <Chip>{notes?.length ?? 0}</Chip>
        </PopoverHeader>
        {notes?.length ? (
          notes.map((n) => (
            <PopoverItem
              key={n.id}
              lead={<Dot tone={n.tone ?? 'grey'} />}
              title={n.title}
              subtitle={n.subtitle}
              onClick={() => {
                setMenu(null);
                if (n.onClick) guard(n.onClick);
              }}
            />
          ))
        ) : (
          <EmptyState>{t('notifications.empty')}</EmptyState>
        )}
      </Popover>
    </ShellFrame>
  );
}
