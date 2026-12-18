import { useLanguage } from '../i18n/useLanguage';
import { useEffect, useId, useRef, useState } from 'react';
import { Ellipsis } from 'lucide-react';

export default function RowActions({ label, children }) {
  const { t } = useLanguage();
  const id = useId();
  const trigger = useRef(null);

  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const menu = document.getElementById(id);
    function dismiss(event) {
      if (event.target !== menu) menu.hidePopover();
    }
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [id, open]);

  function positionActions(event) {
    if (event.newState !== 'open') return;
    const button = trigger.current.getBoundingClientRect();
    const menu = event.currentTarget;
    const above = button.bottom + 212 > window.innerHeight;
    menu.style.left = `${Math.max(8, button.right - 196)}px`;
    menu.style.top = above ? 'auto' : `${button.bottom + 4}px`;
    menu.style.bottom = above ? `${window.innerHeight - button.top + 4}px` : 'auto';
    menu.style.maxHeight = `${Math.max(80, (above ? button.top : window.innerHeight - button.bottom) - 12)}px`;
  }

  return (
    <div className="text-right">
      <button
        ref={trigger}
        type="button"
        popoverTarget={id}
        aria-label={t('Actions for {name}', { name: label })}
        className="inline-grid size-9 place-items-center rounded-lg border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
      >
        <Ellipsis size={18} aria-hidden="true" />
      </button>
      <div
        id={id}
        popover="auto"
        role="group"
        aria-label={label}
        className="row-actions"
        onBeforeToggle={positionActions}
        onToggle={(event) => setOpen(event.newState === 'open')}
        onClick={(event) => {
          if (event.currentTarget.hidePopover && event.target.closest('button, a')) event.currentTarget.hidePopover();
        }}
      >
        {children}
      </div>
    </div>
  );
}
