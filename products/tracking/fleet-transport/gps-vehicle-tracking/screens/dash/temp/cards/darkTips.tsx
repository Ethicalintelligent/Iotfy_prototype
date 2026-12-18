// One tooltip look on the Temperature tab (15 Dec 2026, Azeem: "tooltips all should be the same, some have
// the normal HTML tooltip"). Every element with a `title` inside the given box shows the Fuel tab's dark
// tooltip (`CTip`, `.dft-ctip`) instead of the browser's: on hover the title moves to `data-tip` (so the
// browser shows nothing) and the text is drawn dark; "a · b · c" texts show "a" as the heading and the rest
// as lines. Cards keep writing plain `title` texts, so new ones get the same look automatically.
import { useEffect, useState, type RefObject } from 'react';
import { CTip, type TipAt } from '../../fuel/parts';
import '../../fuel.css';

function body(text: string) {
  const parts = text.split(' · ').map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2)
    return <div style={{ whiteSpace: 'normal' }}>{text}</div>;
  return (
    <>
      <div className="ct1" style={{ whiteSpace: 'normal' }}>
        <b>{parts[0]}</b>
      </div>
      {parts.slice(1).map((p, i) => (
        <div key={i} style={{ whiteSpace: 'normal' }}>
          {p}
        </div>
      ))}
    </>
  );
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** 16 Dec 2026 (the developer's request: "no need of hover where it only repeats the text; hover only where
 *  it is needed"): true when every part of the tip is already written in the element and nothing of it is
 *  cut off, so the tip would only repeat what is on screen (e.g. "High range" on the High range row). A
 *  text cut with "…" keeps its tip, so the full text can still be read. */
function repeatsVisible(el: HTMLElement, text: string): boolean {
  const cut = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
  if (cut) return false;
  const seen = norm(el.innerText || el.textContent || '');
  return text.split(' · ').every((p) => !norm(p) || seen.includes(norm(p)));
}

export function DarkTips({ root }: { root: RefObject<HTMLElement> }) {
  const [at, setAt] = useState<TipAt>(null);
  useEffect(() => {
    const box = root.current;
    if (!box) return;
    let cur: HTMLElement | null = null;
    const over = (e: Event) => {
      const t = e.target as Element | null;
      const el = t?.closest?.('[title],[data-tip]') as HTMLElement | null;
      if (!el || !box.contains(el)) return;
      // a card that draws its own hover (e.g. the Activity Overview bars, 17 Dec 2026) opts out
      if (el.closest('[data-no-dark-tip]')) return;
      const title = el.getAttribute('title');
      if (title != null) {
        el.setAttribute('data-tip', title);
        el.removeAttribute('title');
      }
      const text = el.getAttribute('data-tip') || '';
      if (el === cur) return;
      cur = el;
      setAt(text && !repeatsVisible(el, text) ? { el, html: body(text), fit: true } : null);
    };
    const out = (e: Event) => {
      if (!cur) return;
      const to = (e as MouseEvent).relatedTarget as Node | null;
      if (to && cur.contains(to)) return;
      cur = null;
      setAt(null);
    };
    const hide = () => {
      cur = null;
      setAt(null);
    };
    box.addEventListener('mouseover', over);
    box.addEventListener('mouseout', out);
    window.addEventListener('scroll', hide, true);
    return () => {
      box.removeEventListener('mouseover', over);
      box.removeEventListener('mouseout', out);
      window.removeEventListener('scroll', hide, true);
    };
  }, [root]);
  return <CTip at={at} />;
}
