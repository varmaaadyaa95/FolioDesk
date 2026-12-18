import { useLanguage, usePageTitle } from '../i18n/useLanguage';
import { useCallback, useEffect, useState } from 'react';
import AppLayout from '../components/AppLayout';
import SystemStatusCard from '../components/SystemStatusCard';
import { fetchHealthStatus } from '../services/healthService';

export default function HomePage() {
  const { t } = useLanguage();
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  usePageTitle(t('System Status'));

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchHealthStatus();
      setHealth(data);
    } catch (err) {
      setHealth(err.data || null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function runInitialCheck() {
      try {
        const data = await fetchHealthStatus();
        if (active) {
          setHealth(data);
          setError('');
        }
      } catch (err) {
        if (active) {
          setHealth(err.data || null);
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    runInitialCheck();

    return () => {
      active = false;
    };
  }, []);

  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
          {t('System status')}
        </h1>

        <SystemStatusCard
          health={health}
          loading={loading}
          error={error}
          onRefresh={handleRefresh}
        />
      </div>
    </AppLayout>
  );
}
