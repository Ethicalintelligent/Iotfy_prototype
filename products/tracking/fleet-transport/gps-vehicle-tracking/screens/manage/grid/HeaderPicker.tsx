// 14 Dec 2026 (Heeba): "like Reports": from a 1280px window the Manage module picker sits in the
// IoTIFY header row after "Manage" (the recorded HeaderSlot exception, as Reports' report picker),
// and the search and table tools move into the table card's top row. Narrower windows keep the
// toolbar in its own row, as before.
import { useEffect, useState, type ReactNode } from 'react';
import { HeaderSlot } from '@iotify/app-kit';
import { stTheme } from '../../smart-track/kit';
import { t } from '../locales';

const HEADER_QUERY = '(min-width: 1280px)';

/** True while the window is wide enough for the picker in the header row. */
export function useHeaderPicker() {
  const [wide, setWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(HEADER_QUERY).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(HEADER_QUERY);
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

/** The module picker in the header row, wrapped in the page's scope and frame classes so its styles
 *  apply unchanged. The hidden stub keeps the module-look selectors
 *  (`.td-manage:has(> .td-manage__bar > .td-manage__module)`) matching. Render it as a direct child
 *  of `.td-manage`. */
export function HeaderPicker({ picker }: { picker: ReactNode }) {
  return (
    <>
      <HeaderSlot side="left">
        <section
          className="st-manage gp-mg-head"
          data-st=""
          data-theme={stTheme()}
          aria-label={t('grid.manageModule')}
        >
          <div className="td-manage">
            <div className="td-manage__bar">{picker}</div>
          </div>
        </section>
      </HeaderSlot>
      <div className="td-manage__bar gp-mg-stub" style={{ display: 'none' }} aria-hidden="true">
        <span className="td-manage__module" />
      </div>
    </>
  );
}
