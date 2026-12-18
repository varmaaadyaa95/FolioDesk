import { useLanguage } from '../i18n/useLanguage';
import { useEffect, useRef } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Users, BriefcaseBusiness, CalendarClock, ChartPie,
  ChartNoAxesCombined, Files, Settings2, Activity, X,
} from 'lucide-react';
import BrandLogo from './BrandLogo';

const NAV_GROUPS = [
  {
    label: 'Practice',
    items: [
      { icon: LayoutDashboard, label: 'Dashboard', to: '/dashboard' },
      { icon: Users, label: 'Clients', to: '/clients' },
    ],
  },
  {
    label: 'Portfolios',
    items: [
      { icon: BriefcaseBusiness, label: 'Investments', to: '/investments' },
      { icon: CalendarClock, label: 'SIP management', to: '/sip-management' },
      { icon: ChartPie, label: 'Asset allocation', to: '/asset-allocation' },
      { icon: ChartNoAxesCombined, label: 'Performance', to: '/performance' },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { icon: Files, label: 'Reports', to: '/reports' },
      { icon: Settings2, label: 'Settings', to: '/settings' },
      { icon: Activity, label: 'System status', to: '/system-status' },
    ],
  },
];

export default function Sidebar({ mobileOpen, onClose }) {
  const { t } = useLanguage();
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!mobileOpen) return undefined;

    previousFocusRef.current = document.activeElement;
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key === 'Tab' && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current instanceof HTMLElement) {
        previousFocusRef.current.focus();
      }
    };
  }, [mobileOpen, onClose]);

  const linkClass = ({ isActive }) =>
    `flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
      isActive
        ? 'bg-accent-soft font-semibold text-accent'
        : 'font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 hover:text-slate-900 dark:hover:bg-slate-800/60 dark:hover:text-white'
    }`;

  const navContent = (
    <div className="flex flex-1 flex-col justify-between gap-8 px-3 py-6">
      <nav className="space-y-7" aria-label={t('Sidebar Navigation')}>
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
              {t(group.label)}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className={linkClass}
                >
                  <item.icon size={17} strokeWidth={1.8} aria-hidden="true" />
                  {t(item.label)}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 px-3 pt-4 dark:border-slate-800">
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {t('For advisory tracking only. Trades cannot be placed here.')}
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-[228px] shrink-0 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        <div className="sticky top-0 flex h-screen flex-col overflow-y-auto">
          <Link
            to="/dashboard"
            className="flex h-16 shrink-0 items-center border-b border-slate-200 px-6 dark:border-slate-800"
          >
            <BrandLogo showSubtitle={false} width={124} />
          </Link>
          {navContent}
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t('Navigation menu')}
        >
          <div
            className="fixed inset-0 bg-slate-900/30 dark:bg-slate-950/75"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside
            ref={drawerRef}
            className="relative z-10 flex w-68 max-w-[80vw] flex-col border-r border-slate-200 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-5 dark:border-slate-800">
              <Link
                to="/dashboard"
                onClick={onClose}
                className="flex items-center"
              >
                <BrandLogo showSubtitle={false} width={124} />
              </Link>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label={t('Close navigation menu')}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-1 flex-col overflow-y-auto">{navContent}</div>
          </aside>
        </div>
      )}
    </>
  );
}
