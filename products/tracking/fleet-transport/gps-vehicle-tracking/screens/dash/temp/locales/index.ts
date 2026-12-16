// Dashboard › Temperature tab texts, in the Dashboard's namespace 'vts-dash' under `temp`.
// Shared texts (states, profiles, alert types, periods) are `temp.common.*` (locales/common.ts);
// each card registers its own file (locales/<card>.ts, `{ en, ar }`) with `register('<card>', …)`
// and reads it with `tt('<card>.<key>')`. Call `tt` at render time, never at module load.
import { activeLanguage, addTranslations, tr } from '@iotify/ui';
import { common } from './common';

export const NS = 'vts-dash';

type Opts = Parameters<typeof tr>[2];
/** A Temperature tab text: `tt('common.state.ok')` reads `temp.common.state.ok`. */
export const tt = (key: string, opts?: Opts) => tr(NS, 'temp.' + key, opts);

/** Registers a card's texts under `temp.<card>`. */
export function register<T extends object>(card: string, texts: { en: T; ar: T }) {
  addTranslations(NS, { temp: { [card]: texts.en } }, { temp: { [card]: texts.ar } } as never);
}
register('common', common);

/** True while Arabic is shown. */
export const isAr = () => activeLanguage() === 'ar';
