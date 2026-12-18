import { useLanguage } from '../i18n/useLanguage';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export default function ProtectedRoute({ children }) {
  const { t } = useLanguage();
  const { isAuthenticated, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas dark:bg-slate-950">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-accent dark:border-slate-700" />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('Verifying advisor session...')}
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
