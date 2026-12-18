import DisplayControls from './DisplayControls';
import { useLanguage } from '../i18n/useLanguage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, Menu, Search, X } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/useAuth';
import { usePreferences } from '../context/usePreferences';
import { fetchSipReminders, markSipReminderRead } from '../services/sipService';

export default function Topbar({ onMenuClick }) {
  const { t, formatEnumLabel, formatDate } = useLanguage();
  const { advisor, logout } = useAuth();
  const { formatCurrency } = usePreferences();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [sipAlerts, setSipAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [alertsError, setAlertsError] = useState('');
  const [ackError, setAckError] = useState('');
  const [ackAnnouncement, setAckAnnouncement] = useState('');
  const [acknowledgingId, setAcknowledgingId] = useState(null);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const bellButtonRef = useRef(null);
  const profileButtonRef = useRef(null);
  const desktopSearchRef = useRef(null);
  const mobileSearchRef = useRef(null);

  const loadReminders = useCallback(async () => {
    setAlertsLoading(true);
    setAlertsError('');
    try {
      const list = await fetchSipReminders();
      if (Array.isArray(list)) {
        setSipAlerts(list);
      }
    } catch (err) {
      setAlertsError(err?.message || 'Unable to load SIP reminders.');
    } finally {
      setAlertsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchSipReminders()
      .then((list) => {
        if (active && Array.isArray(list)) {
          setSipAlerts(list);
        }
      })
      .catch((err) => {
        if (active) {
          setAlertsError(err?.message || 'Unable to load SIP reminders.');
        }
      })
      .finally(() => {
        if (active) {
          setAlertsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleAcknowledge(reminderId) {
    setAckError('');
    setAckAnnouncement('');
    setAcknowledgingId(reminderId);
    try {
      await markSipReminderRead(reminderId);
      setSipAlerts((prev) =>
        prev.map((item) => (item.id === reminderId ? { ...item, isRead: true } : item))
      );
      setAckAnnouncement('Reminder marked as read.');
    } catch (err) {
      setAckError(err?.message || 'Could not mark reminder as read.');
    } finally {
      setAcknowledgingId(null);
    }
  }

  const unreadAlerts = sipAlerts.filter((item) => !item.isRead);
  const unreadBadgeText = unreadAlerts.length > 99 ? '99+' : String(unreadAlerts.length);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        if (notificationsOpen) {
          setNotificationsOpen(false);
          bellButtonRef.current?.focus();
        } else if (profileOpen) {
          setProfileOpen(false);
          profileButtonRef.current?.focus();
        } else if (mobileSearchOpen) {
          setMobileSearchOpen(false);
        }
        return;
      }

      const targetTag = event.target?.tagName?.toLowerCase();
      const isEditable =
        targetTag === 'input' ||
        targetTag === 'textarea' ||
        targetTag === 'select' ||
        event.target?.isContentEditable;

      if ((event.key === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !isEditable)) {
        event.preventDefault();
        if (window.innerWidth < 768) {
          setMobileSearchOpen(true);
          requestAnimationFrame(() => mobileSearchRef.current?.focus());
        } else {
          desktopSearchRef.current?.focus();
        }
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notificationsOpen, profileOpen, mobileSearchOpen]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    setMobileSearchOpen(false);
    navigate(trimmed ? `/clients?search=${encodeURIComponent(trimmed)}` : '/clients');
  }

  async function handleLogout() {
    setProfileOpen(false);
    await logout();
    navigate('/login');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-16 items-center justify-between gap-1 px-2 sm:gap-4 sm:px-6 lg:px-7 2xl:px-10">
        <div className="flex shrink-0 items-center gap-1 sm:gap-2 lg:hidden">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label={t('Open navigation menu')}
            className="inline-flex min-h-11 min-w-11 max-[380px]:min-w-9 items-center justify-center rounded text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link to="/dashboard" className="mobile-logo inline-flex items-center">
            <BrandLogo showSubtitle={false} width={105} />
          </Link>
        </div>

        <form onSubmit={handleSearchSubmit} className="hidden max-w-sm min-w-0 flex-1 md:block">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            {!searchQuery && (
              <kbd aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded border border-slate-300 px-1.5 text-xs text-slate-500 dark:border-slate-600 dark:text-slate-400">/</kbd>
            )}
            <input
              ref={desktopSearchRef}
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t('Search clients…')}
              aria-label={t('Global client search')}
              aria-keyshortcuts="Meta+K Control+K /"
              className="w-full rounded-lg border border-slate-200 bg-canvas py-2 pl-9 pr-9 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-accent focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-slate-900"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  desktopSearchRef.current?.focus();
                }}
                aria-label={t('Clear search')}
                className="absolute right-1.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </form>

        <div className="topbar-actions flex shrink-0 items-center gap-0.5 sm:gap-2">
          <DisplayControls />
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen((prev) => {
                const next = !prev;
                if (next) {
                  requestAnimationFrame(() => mobileSearchRef.current?.focus());
                }
                return next;
              });
            }}
            aria-label={mobileSearchOpen ? t('Close client search') : t('Open client search')}
            aria-expanded={mobileSearchOpen}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded text-slate-600 hover:bg-slate-100 hover:text-slate-900 md:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            {mobileSearchOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div className="relative" ref={notifRef}>
            <button
              ref={bellButtonRef}
              type="button"
              onClick={() => {
                setNotificationsOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label={
                unreadAlerts.length > 0
                  ? t('View SIP reminders ({count} unread)', { count: unreadAlerts.length })
                  : t('View SIP reminders')
              }
              aria-expanded={notificationsOpen}
              aria-haspopup="true"
              className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded text-slate-600 hover:bg-slate-100 hover:text-slate-900 md:min-h-9 md:min-w-9 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadAlerts.length > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded bg-equity px-1 text-[10px] font-semibold tabular-nums text-white md:right-0 md:top-0">
                  {unreadBadgeText}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div
                role="region"
                aria-label={t('SIP Reminders')}
                className="fixed inset-x-4 top-16 mt-1 rounded-xl border border-slate-200 bg-white p-3 shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('SIP Reminders')}
                  </p>
                  <Link
                    to="/sip-management"
                    onClick={() => setNotificationsOpen(false)}
                    className="inline-flex min-h-9 items-center text-xs font-semibold text-accent hover:text-action"
                  >
                    {t('Manage SIPs')}
                  </Link>
                </div>

                <span className="sr-only" aria-live="polite">
                  {t(ackAnnouncement)}
                </span>

                {alertsError && (
                  <div
                    role="alert"
                    className="mt-2 flex items-center justify-between gap-2 rounded bg-[#FEF2F2] px-2.5 py-2 text-xs text-red-700 dark:bg-rose-950/50 dark:text-rose-300"
                  >
                    <span>{t(alertsError)}</span>
                    <button
                      type="button"
                      onClick={loadReminders}
                      className="shrink-0 font-semibold underline"
                    >
                      {t('Retry')}
                    </button>
                  </div>
                )}

                {ackError && (
                  <p
                    role="alert"
                    className="mt-2 rounded bg-[#FEF2F2] px-2.5 py-1.5 text-xs text-red-700 dark:bg-rose-950/50 dark:text-rose-300"
                  >
                    {t(ackError)}
                  </p>
                )}

                {alertsLoading ? (
                  <p className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                    {t('Loading SIP reminders...')}
                  </p>
                ) : !alertsError && sipAlerts.length === 0 ? (
                  <p className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                    {t('No SIP reminders due in the upcoming window.')}
                  </p>
                ) : (
                  <ul className="mt-2 max-h-64 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {sipAlerts.map((item) => (
                      <li key={item.id} className="py-2.5">
                        <Link
                          to={`/sip-management/${item.sipPlanId}`}
                          onClick={() => setNotificationsOpen(false)}
                          className="block rounded px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {!item.isRead && (
                                <span
                                  aria-hidden="true"
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-equity"
                                />
                              )}
                              <span className="truncate">{item.clientName}</span>
                            </span>
                            <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                              {formatCurrency(item.installmentAmount)}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            {item.investmentName}
                          </p>
                        </Link>
                        <div className="mt-1 flex items-center justify-between gap-2 px-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="tabular-nums">
                            {t('Due')} {formatDate(item.dueDate)} · {formatEnumLabel(item.frequency)}
                          </span>
                          {item.isRead ? (
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {t('Read')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={acknowledgingId === item.id}
                              onClick={() => handleAcknowledge(item.id)}
                              className="inline-flex min-h-8 items-center font-semibold text-accent hover:text-action disabled:opacity-50"
                            >
                              {acknowledgingId === item.id ? t('Saving...') : t('Mark read')}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="relative" ref={profileRef}>
            <button
              ref={profileButtonRef}
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotificationsOpen(false);
              }}
              aria-label={t('Advisor account menu')}
              aria-expanded={profileOpen}
              aria-haspopup="true"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 sm:px-2.5 text-sm font-medium text-slate-900 transition hover:bg-slate-100 md:min-h-9 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-action text-xs font-semibold text-on-action">
                {(advisor?.name || t('Advisor')).trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}
              </span>
              <span className="hidden max-w-36 truncate lg:block">{advisor?.name || t('Advisor')}</span>
              <ChevronDown size={15} className="hidden lg:block" aria-hidden="true" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {advisor?.name}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {advisor?.email}
                  </p>
                </div>

                <div className="py-1">
                  <Link
                    to="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex min-h-11 items-center rounded-lg px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-100 md:min-h-9 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {t('Settings')}
                  </Link>
                  <Link
                    to="/system-status"
                    onClick={() => setProfileOpen(false)}
                    className="flex min-h-11 items-center rounded-lg px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-100 md:min-h-9 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {t('System Status')}
                  </Link>
                </div>

                <div className="border-t border-slate-100 pt-1 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-11 w-full items-center rounded-lg px-3 py-1.5 text-left text-sm font-medium text-red-700 hover:bg-[#FEF2F2] md:min-h-9 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  >
                    {t('Log out')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {mobileSearchOpen && (
        <form
          onSubmit={handleSearchSubmit}
          className="border-t border-slate-100 bg-white px-4 py-2.5 md:hidden dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="relative">
            <input
              ref={mobileSearchRef}
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t('Search clients…')}
              aria-label={t('Global client search')}
              className="w-full rounded-lg border border-slate-200 bg-canvas py-2 pl-3 pr-9 text-sm text-slate-900 outline-none placeholder:text-slate-500 focus:border-accent focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-slate-900"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  mobileSearchRef.current?.focus();
                }}
                aria-label={t('Clear search')}
                className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </form>
      )}
    </header>
  );
}
