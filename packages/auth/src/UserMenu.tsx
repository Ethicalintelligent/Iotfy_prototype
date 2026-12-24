import { useEffect, useState, type ReactNode } from 'react';
import {
  Avatar,
  Button,
  IconButton,
  Modal,
  Popover,
  PopoverHeader,
  PopoverItem,
  PopoverSection,
  PopoverSeparator,
  Chip,
  accentFromSetting,
  applyTheme,
  modeFromSetting,
  setLanguage,
  themeSwitchable,
  useT,
} from '@iotify/ui';
import { useConnectionInfo, useUserSettings } from '@iotify/data';
import { useAuth } from './AuthProvider';
import { ROLE_NAMES, ROLE_TONE, accountOf, companyById } from './logic';
import { ProfilePanel } from './account/ProfilePanel';
import { SettingsPanel } from './account/SettingsPanel';
import { NS, roleKey } from './locales';

/**
 * The avatar button (top right) and its menu: who is signed in, the role switcher (demo only; not
 * in the Customer Apps, IT-0077), app-specific items, My Profile and Application Settings (right-hand
 * panels, IT-0077), and Sign out.
 */
export function UserMenu({ children }: { children?: ReactNode }) {
  const auth = useAuth();
  const t = useT(NS);
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<'profile' | 'settings' | null>(null);
  // Sign out asks first (24 Dec 2026, Heeba: the confirmation was missing)
  const [askOut, setAskOut] = useState(false);
  const neon = useNeonStatus();
  useSavedTheme(auth.user?.id ?? null);
  if (!auth.user || !auth.role) return null;
  const roleStored =
    auth.directory?.roles.find((r) => r.id === auth.user!.role_id)?.name || ROLE_NAMES[auth.role];
  // the known role names in the language shown; other names from the database stay as they are
  const rk = roleKey(roleStored);
  const roleName = rk ? t(`roles.${rk}`) : roleStored;
  // The company (or dealer) the user belongs to, for My Profile's Company Name.
  const dir = auth.directory;
  const company =
    companyById(dir?.companies ?? [], auth.companyId)?.name ??
    dir?.dealers.find((d) => d.id === (auth.user!.dealer_id ?? auth.dealerId))?.name ??
    auth.brand.name;
  // Customer Apps: no "Switch user (demo)" (IT-0077). Admin Console and Partner Portal keep it.
  const others =
    auth.support || auth.app === 'customer'
      ? []
      : auth
          .loginUsers({ app: auth.app })
          .filter((u) => u.id !== auth.user!.id)
          // Colleagues (same company or dealer) first, then everyone else.
          .sort(
            (a, b) =>
              Number(accountOf(b) === accountOf(auth.user!)) -
              Number(accountOf(a) === accountOf(auth.user!)),
          )
          .slice(0, 8);
  return (
    <>
      <IconButton
        icon="user"
        label={t('menu.account')}
        title={`${auth.user.name ?? ''} · ${neon.text}`}
        data-neon={neon.state}
        active={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Avatar
          name={auth.user.name ?? '?'}
          tone={ROLE_TONE[auth.role]}
          size={26}
          status={neon.color}
        />
      </IconButton>
      <Popover open={open} onClose={() => setOpen(false)} label={t('menu.account')}>
        <PopoverHeader label={auth.support ? t('menu.supportSession') : t('menu.signedIn')}>
          {/* the role pill in the theme colour (24 Dec 2026, Heeba): tone "blue" is the selection tint, which follows the accent */}
          <Chip tone="blue">{roleName}</Chip>
        </PopoverHeader>
        <PopoverItem
          lead={<Avatar name={auth.user.name ?? '?'} tone={ROLE_TONE[auth.role]} />}
          title={auth.user.name}
          subtitle={auth.appName}
          selected
        />
        <div onClick={() => setOpen(false)}>{children}</div>
        {others.length > 0 && (
          <>
            <PopoverSeparator />
            <PopoverSection>{t('menu.switchUser')}</PopoverSection>
            {others.map((u) => (
              <PopoverItem
                key={u.id}
                icon="swap"
                title={u.name}
                onClick={() => {
                  setOpen(false);
                  auth.switchUser(String(u.id));
                }}
              />
            ))}
          </>
        )}
        {!auth.support && (
          <>
            <PopoverSeparator />
            <PopoverItem
              icon="user"
              title={t('menu.profile')}
              onClick={() => {
                setOpen(false);
                setPanel('profile');
              }}
            />
            <PopoverItem
              icon="sliders"
              title={t('menu.settings')}
              onClick={() => {
                setOpen(false);
                setPanel('settings');
              }}
            />
            <PopoverSeparator />
            <PopoverItem
              icon="out"
              title={t('menu.signOut')}
              danger
              onClick={() => {
                setOpen(false);
                setAskOut(true);
              }}
            />
          </>
        )}
      </Popover>
      <Modal
        open={askOut}
        onClose={() => setAskOut(false)}
        title={t('menu.signOutTitle')}
        maxWidth={400}
        footer={
          <>
            <Button
              variant="danger"
              icon="out"
              // the popup focuses Cancel, not Sign out, so Enter does not sign out by accident
              data-skipfocus
              onClick={() => {
                setAskOut(false);
                auth.signOut();
              }}
            >
              {t('menu.signOut')}
            </Button>
            {/* Sign out left, Cancel right (24 Dec 2026, Heeba; as the delete pop-ups) */}
            <Button onClick={() => setAskOut(false)}>{t('common.cancel')}</Button>
          </>
        }
      >
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: 'var(--text-md)' }}>{t('menu.signOutText')}</p>
      </Modal>
      {panel === 'profile' && auth.user.id != null && (
        <ProfilePanel
          userId={auth.user.id}
          company={company}
          roleName={roleName}
          fallback={auth.user}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'settings' && auth.user.id != null && (
        <SettingsPanel userId={auth.user.id} onClose={() => setPanel(null)} />
      )}
    </>
  );
}

/** The avatar dot: green when Neon answers, amber while connecting, red with Neon's error. */
function useNeonStatus() {
  const info = useConnectionInfo();
  const t = useT(NS);
  if (info.isError)
    return {
      state: 'error',
      color: 'var(--danger)',
      text: t('neon.error', { msg: info.error.message }),
    };
  if (!info.data)
    return { state: 'connecting', color: 'var(--warning)', text: t('neon.connecting') };
  return {
    state: 'live',
    color: 'var(--success)',
    text: t('neon.live', { db: info.data.database }),
  };
}

/**
 * After sign-in, the signed-in user's saved Application Settings (theme mode, primary colour) win
 * over this browser's choice: applied and cached once they arrive, so the same look follows the
 * account to every browser and device. Nothing saved yet (or the table missing): this browser's
 * choice stays. Only in apps that offer the choice (Customer Apps).
 */
function useSavedTheme(userId: number | null) {
  const switchable = themeSwitchable();
  const q = useUserSettings({ user_id: userId ?? -1 }, { enabled: switchable && userId != null });
  const row = q.data?.[0];
  const mode = row?.theme_mode;
  const color = row?.theme_color;
  const language = row?.language;
  // The saved language (English / Arabic) is restored the same way, once per sign-in; it shows
  // only in products that offer languages (GPS Vehicle Tracking).
  useEffect(() => {
    if (!switchable || !language || userId == null) return;
    const key = 'app-language-synced';
    const stamp = `${userId}:${language}`;
    try {
      if (sessionStorage.getItem(key) === stamp) return;
      sessionStorage.setItem(key, stamp);
    } catch {
      /* no session storage: apply every time */
    }
    setLanguage(language);
  }, [switchable, language, userId]);
  useEffect(() => {
    if (!switchable || !mode || userId == null) return;
    // Once per sign-in (this tab's session): afterwards a choice made in this browser and not yet
    // saved stays, even across a reload. A save changes the row, so it applies again.
    const key = 'app-theme-synced';
    const stamp = `${userId}:${mode}:${color}`;
    try {
      if (sessionStorage.getItem(key) === stamp) return;
      sessionStorage.setItem(key, stamp);
    } catch {
      /* no session storage: apply every time */
    }
    applyTheme(modeFromSetting(mode), accentFromSetting(color));
  }, [switchable, mode, color, userId]);
}
