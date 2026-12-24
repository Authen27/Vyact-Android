// Aurora top pull-down sheet (v10.1) — the shared gesture for the notification
// centre and the household switcher. A glass panel drawn from the top edge,
// full-width on mobile, a centered 720px column on desktop. Dismiss via
// swipe-up, scrim tap, Esc, or the grabber.
// v10.133.0 (Track Q5; audit FE-UIS-07): focus moves into the sheet, Tab stays inside it, and closing returns focus
// to whatever opened it (useFocusTrap). A keyboard user used to tab straight out of the notifications, the household
// switcher and the phone's account menu into the page behind.
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useFocusTrap } from '../../lib/focusTrap';
import { AnimatePresence, motion } from 'framer-motion';
import { scrim, sheetDown, sheetUp } from '../../lib/motion';

interface Props {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  /** Sticky header inside the sheet (title row + actions). */
  header?: ReactNode;
  /** Sticky footer (e.g. settings link) above the grabber. */
  footer?: ReactNode;
  children: ReactNode;
  /** v10.148.1 — on phones, rise from the bottom like every other sheet (thumb reach); desktop keeps the drop from the top. */
  bottomOnPhone?: boolean;
}

const PHONE = '(max-width: 639px)';
function usePhone(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(PHONE).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE);
    if (!mq) return;
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

export default function PullDownSheet({ open, onClose, ariaLabel, header, footer, children, bottomOnPhone }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const bottom = usePhone() && !!bottomOnPhone;
  useFocusTrap(dialogRef, open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="scrim"
          className={`fixed inset-0 z-[200] flex justify-center ${bottom ? 'items-end' : 'items-start'}`}
          style={{ background: 'rgba(5,10,12,0.55)', backdropFilter: 'blur(3px)' }}
          onClick={e => { if (e.target === e.currentTarget) onClose(); }}
          variants={scrim} initial="hidden" animate="visible" exit="exit"
        >
          <motion.div
            ref={dialogRef} tabIndex={-1}
            role="dialog" aria-modal="true" aria-label={ariaLabel}
            data-placement={bottom ? 'bottom' : 'top'}
            className={`glass-panel w-full sm:max-w-[720px] max-h-[92dvh] flex flex-col outline-none ${bottom ? 'rounded-t-r4 pb-[env(safe-area-inset-bottom)]' : 'rounded-b-r4'}`}
            style={bottom ? { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 } : { borderTopLeftRadius: 0, borderTopRightRadius: 0 }}
            variants={bottom ? sheetUp : sheetDown} initial="hidden" animate="visible" exit="exit"
          >
            {bottom && <button onClick={onClose} aria-label="Close" className="w-11 h-[5px] rounded-full bg-ink-dim/55 mx-auto mt-2 mb-1 flex-shrink-0 border-none cursor-pointer p-0" />}
            {header && <div className={`px-5 sm:px-6 flex-shrink-0 ${bottom ? 'pt-1' : 'pt-[max(14px,env(safe-area-inset-top))]'}`}>{header}</div>}
            {/* min-h-0 (not flex-1): the body sizes to its content and only
                scrolls once the sheet hits its 92dvh cap. flex-1 here collapses
                to flex-basis:0 in a content-sized sheet and hides all content. */}
            <div className="min-h-0 overflow-y-auto px-5 sm:px-6 py-2">{children}</div>
            {footer && <div className="px-5 sm:px-6 py-2 border-t border-line flex-shrink-0">{footer}</div>}
            {!bottom && <button onClick={onClose} aria-label="Close" className="w-11 h-[5px] rounded-full bg-ink-dim/55 mx-auto mb-2 mt-1 flex-shrink-0 border-none cursor-pointer p-0" />}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
