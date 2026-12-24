import { ArrowUp, PenLine } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { useKeyboard } from '../drag';
import { useToday } from '../ui';
import { Drafts, example, UnitChoice, useEntry } from './entry';

/** The foot of the phone: the line to write on, always under the thumb, over the three pages.
    While it is being written on, the pages step aside and it stands on the keyboard. */
export function Dock({ here, children }: { here: boolean; children: ReactNode }) {
  const today = useToday();
  const e = useEntry(today);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useKeyboard(box, open);
  const shown = here || open;
  const close = () => e.input.current?.blur();
  return (
    <>
      {open && <div className="dock-off" aria-hidden onMouseDown={(ev) => ev.preventDefault()} onClick={close} />}
      <div className="dock" ref={box} data-open={open || undefined}>
        <form
          className="composer" data-shown={shown || undefined}
          onSubmit={(ev) => { ev.preventDefault(); if (e.text.trim()) e.submit(); else close(); }}
          // A tap on a button here leaves the keyboard where it is.
          onMouseDown={(ev) => { if (ev.target !== e.input.current) ev.preventDefault(); }}
        >
          <div>
            {shown && (open || e.drafts.length > 0) && (
              <div className="composer-more">
                <Drafts e={e} today={today} />
                <div className="composer-unit"><span>المبالغ بالليرة أو بالدولار</span><UnitChoice e={e} /></div>
              </div>
            )}
            <div className="composer-line">
              <PenLine aria-hidden />
              <input
                id="line" ref={e.input} type="text" value={e.text} autoComplete="off" autoCorrect="off" enterKeyHint="send" maxLength={400} tabIndex={shown ? undefined : -1}
                aria-label="شو صرفت؟" aria-describedby="drafts" placeholder={open ? example(e.unit) : 'شو صرفت؟'}
                onChange={(ev) => e.type(ev.target.value)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
              />
              {e.text.trim() && <button type="submit" className="send" aria-label="سجّل" disabled={!e.drafts.length}><ArrowUp aria-hidden /></button>}
            </div>
          </div>
        </form>
        <div className="dock-row" data-shown={!open || undefined}>
          <div>
            {children}
            {!here && <button type="button" className="write" aria-label="سجّل مصروف" onClick={() => e.input.current?.focus()}><PenLine aria-hidden /></button>}
          </div>
        </div>
      </div>
    </>
  );
}
