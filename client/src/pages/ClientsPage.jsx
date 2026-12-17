import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Copy, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ClientFormModal from '../components/ClientFormModal';
import UndoToast from '../components/UndoToast';
import { ErrorState, LoadingState } from '../components/StateFeedback';
import { useDeferredDelete } from '../hooks/useDeferredDelete';
import {
  createClient,
  deleteClient,
  fetchClients,
  updateClient,
} from '../services/clientService';
import { formatDate, pluralize } from '../utils/formatters';

function CopyableContact({ value, fieldKey, label, copiedKey, onCopy, className = '' }) {
  if (!value) return null;
  const isCopied = copiedKey === fieldKey;

  return (
    <div className="flex items-center">
      <span className={`group inline-flex items-center gap-1.5 ${className}`}>
        <span>{value}</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCopy(value, fieldKey);
          }}
          aria-label={isCopied ? `Copied ${label}` : `Copy ${label} (${value})`}
          title={isCopied ? 'Copied' : `Copy ${label}`}
          className={`rounded p-1 transition-opacity hover:bg-slate-100 focus:opacity-100 dark:hover:bg-slate-800 ${isCopied
            ? 'inline-flex items-center gap-1 text-emerald-600 opacity-100 dark:text-emerald-400'
            : 'text-slate-400 opacity-0 hover:text-slate-700 group-hover:opacity-100 dark:hover:text-slate-200'
            }`}
        >
          {isCopied ? (
            <>
              <Check size={13} aria-hidden="true" />
              <span className="text-[11px] font-medium">Copied</span>
            </>
          ) : (
            <Copy size={13} aria-hidden="true" />
          )}
        </button>
      </span>
    </div>
  );
}

export default function ClientsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchTerm = searchParams.get('search') || '';

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [copiedKey, setCopiedKey] = useState(null);
  const copyTimerRef = useRef(null);

  const { pendingToast, scheduleDelete, undoDelete, dismissToast } = useDeferredDelete({
    onCommit: async (entry) => {
      await deleteClient(entry.item.id);
    },
    onRestore: (entry) => {
      setClients((prev) => {
        if (prev.some((c) => c.id === entry.item.id)) return prev;
        const next = [...prev];
        const insertAt = Math.min(Math.max(0, entry.index), next.length);
        next.splice(insertAt, 0, entry.item);
        return next;
      });
    },
    onError: (message) => {
      setError(message);
    },
  });

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopyContact(text, fieldKey) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(fieldKey);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedKey(null);
        copyTimerRef.current = null;
      }, 1500);
    } catch {
      // Ignore clipboard failures in restricted browser environments.
    }
  }

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Clients — FolioDesk';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const loadClients = useCallback(async (search = '') => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchClients(search);
      setClients(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadClients(searchTerm);
    }, 250);

    return () => clearTimeout(timer);
  }, [searchTerm, loadClients]);

  function openAddModal() {
    setEditingClient(null);
    setFormModalOpen(true);
  }

  function openEditModal(client) {
    setEditingClient(client);
    setFormModalOpen(true);
  }

  async function handleSaveClient(payload) {
    setSubmitting(true);
    try {
      if (editingClient) {
        await updateClient(editingClient.id, payload);
      } else {
        await createClient(payload);
      }
      setFormModalOpen(false);
      setEditingClient(null);
      await loadClients(searchTerm);
    } finally {
      setSubmitting(false);
    }
  }

  function handleRequestDelete(client) {
    const index = clients.findIndex((c) => c.id === client.id);
    if (index === -1) return;
    setError('');
    setClients((prev) => prev.filter((c) => c.id !== client.id));
    scheduleDelete({
      message: `Deleted ${client.name}`,
      item: client,
      index,
    });
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
            Clients
          </h1>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1E40AF]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Client
          </button>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-800">
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => {
                const val = event.target.value;
                setSearchParams(val.trim() ? { search: val } : {}, { replace: true });
              }}
              placeholder="Search by name, email, or phone..."
              aria-label="Search clients"
              className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-[#1D4ED8] focus:bg-white sm:max-w-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-slate-900"
            />

            <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
              {loading
                ? 'Loading clients...'
                : `${pluralize(clients.length, 'client')} found`}
            </span>
          </div>

          {error && (
            <div className="p-4 sm:px-6">
              <ErrorState
                title="Unable to load clients"
                message={error}
                onRetry={() => loadClients(searchTerm)}
              />
            </div>
          )}

          {loading ? (
            <div className="p-6">
              <LoadingState message="Loading client directory..." />
            </div>
          ) : clients.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {searchTerm ? 'No matching clients found' : 'No clients yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {searchTerm
                  ? 'Try adjusting your search query for name, email, or phone.'
                  : 'Click "Add Client" to onboard your first client.'}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop & Tablet Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                      <th className="px-6 py-3">Client Name</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Date of Birth</th>
                      <th className="px-4 py-3 text-right">Holdings</th>
                      <th className="px-4 py-3 text-right">Active SIPs</th>
                      <th className="px-4 py-3">Created</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {clients.map((client) => (
                      <tr
                        key={client.id}
                        className="transition hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50"
                      >
                        <td className="px-6 py-3.5">
                          <Link
                            to={`/clients/${client.id}`}
                            className="font-semibold text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
                          >
                            {client.name}
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                          <CopyableContact
                            value={client.email}
                            fieldKey={`desktop-email-${client.id}`}
                            label="email"
                            copiedKey={copiedKey}
                            onCopy={handleCopyContact}
                          />
                          <CopyableContact
                            value={client.phone}
                            fieldKey={`desktop-phone-${client.id}`}
                            label="phone number"
                            copiedKey={copiedKey}
                            onCopy={handleCopyContact}
                            className="mt-0.5 tabular-nums text-slate-500 dark:text-slate-400"
                          />
                        </td>
                        <td className="px-4 py-3.5 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {formatDate(client.dateOfBirth)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-slate-900 dark:text-slate-100">
                          {client.investmentCount}
                        </td>
                        <td className="px-4 py-3.5 text-right font-medium tabular-nums text-[#1D4ED8] dark:text-blue-400">
                          {client.activeSipCount}
                        </td>
                        <td className="px-4 py-3.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {formatDate(client.createdAt)}
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              to={`/clients/${client.id}`}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              View
                            </Link>
                            <button
                              type="button"
                              onClick={() => openEditModal(client)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequestDelete(client)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50/60 px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/60"
                            >
                              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                {clients.map((client) => (
                  <div key={client.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/clients/${client.id}`}
                          className="text-base font-semibold text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
                        >
                          {client.name}
                        </Link>
                        <p className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          Added {formatDate(client.createdAt)}
                        </p>
                      </div>
                      <div className="text-right text-xs tabular-nums">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {pluralize(client.investmentCount, 'holding')}
                        </p>
                        <p className="font-medium text-[#1D4ED8] dark:text-blue-400">
                          {pluralize(client.activeSipCount, 'active SIP')}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-0.5 text-xs text-slate-600 dark:text-slate-400">
                      <CopyableContact
                        value={client.email}
                        fieldKey={`mobile-email-${client.id}`}
                        label="email"
                        copiedKey={copiedKey}
                        onCopy={handleCopyContact}
                      />
                      <CopyableContact
                        value={client.phone}
                        fieldKey={`mobile-phone-${client.id}`}
                        label="phone number"
                        copiedKey={copiedKey}
                        onCopy={handleCopyContact}
                        className="tabular-nums"
                      />
                      <p className="tabular-nums text-slate-500 dark:text-slate-400">
                        DOB: {formatDate(client.dateOfBirth)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <Link
                        to={`/clients/${client.id}`}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        View
                      </Link>
                      <button
                        type="button"
                        onClick={() => openEditModal(client)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequestDelete(client)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50/60 px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/60"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <ClientFormModal
        key={editingClient ? `edit-${editingClient.id}` : 'create-client'}
        isOpen={formModalOpen}
        initialClient={editingClient}
        onClose={() => {
          setFormModalOpen(false);
          setEditingClient(null);
        }}
        onSubmit={handleSaveClient}
        submitting={submitting}
      />

      <UndoToast
        isOpen={Boolean(pendingToast)}
        toastKey={pendingToast?.toastKey}
        message={pendingToast?.message}
        onUndo={undoDelete}
        onDismiss={dismissToast}
      />
    </AppLayout>
  );
}
