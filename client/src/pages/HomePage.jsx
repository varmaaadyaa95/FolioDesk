import { useCallback, useEffect, useState } from 'react';
import AppLayout from '../components/AppLayout';
import SystemStatusCard from '../components/SystemStatusCard';
import { fetchHealthStatus } from '../services/healthService';

export default function HomePage() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'System Status — FolioDesk';
    return () => {
      document.title = previousTitle;
    };
  }, []);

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
          System Status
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
