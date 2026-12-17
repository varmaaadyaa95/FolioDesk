import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import AllocationView from '../components/AllocationView';
import { ErrorState, LoadingState } from '../components/StateFeedback';
import { fetchClientAllocation } from '../services/allocationService';

export default function ClientAllocationPage() {
  const { id } = useParams();

  const [allocation, setAllocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Client Asset Allocation — FolioDesk';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadClientAllocation() {
      setLoading(true);
      try {
        const data = await fetchClientAllocation(id);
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
    loadClientAllocation();
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/clients/${id}`}
            className="text-sm font-medium text-slate-600 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            ← Back to Client Details
          </Link>

          <Link
            to="/asset-allocation"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            All Clients Allocation
          </Link>
        </div>

        {loading ? (
          <LoadingState message="Loading client asset allocation..." />
        ) : error ? (
          <ErrorState title="Unable to load client allocation" message={error} />
        ) : (
          <>
            <div>
              <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
                {allocation?.client?.name} — Asset Allocation
              </h1>
              {allocation?.client?.email && (
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {allocation.client.email}
                </p>
              )}
            </div>

            <AllocationView data={allocation} showClientColumn={false} />
          </>
        )}
      </div>
    </AppLayout>
  );
}
