import { useLanguage, usePageTitle } from '../i18n/useLanguage';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import AllocationView from '../components/AllocationView';
import { ErrorState, LoadingState } from '../components/StateFeedback';
import { fetchClients } from '../services/clientService';
import { fetchAdvisorAllocation } from '../services/allocationService';

export default function AssetAllocationPage() {
  const { t } = useLanguage();
  const [clients, setClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [allocation, setAllocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  usePageTitle(t('Asset Allocation'));

  useEffect(() => {
    let active = true;
    async function loadClients() {
      try {
        const list = await fetchClients();
        if (active) setClients(list);
      } catch (err) {
        if (active) setError(err.message);
      }
    }
    loadClients();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadAllocation() {
      setLoading(true);
      try {
        const data = await fetchAdvisorAllocation(selectedClientId);
        if (active) {
          setAllocation(data);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAllocation();
    return () => {
      active = false;
    };
  }, [selectedClientId]);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
            {t('Asset allocation')}
          </h1>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              aria-label={t('Filter asset allocation by client')}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-accent dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="">{t('All Clients')}</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>

            {selectedClientId && (
              <Link
                to={`/clients/${selectedClientId}/allocation`}
                className="inline-flex items-center rounded-lg bg-action px-3.5 py-2 text-sm font-semibold text-on-action hover:bg-action/85"
              >
                {t('Client Allocation View →')}
              </Link>
            )}
          </div>
        </div>

        {loading ? (
          <LoadingState message={t('Calculating asset allocation...')} />
        ) : error ? (
          <ErrorState title={t('Unable to load asset allocation')} message={error} />
        ) : (
          <AllocationView data={allocation} showClientColumn={!selectedClientId} />
        )}
      </div>
    </AppLayout>
  );
}
