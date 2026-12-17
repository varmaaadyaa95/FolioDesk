import { X } from 'lucide-react';

export default function UndoToast({
  isOpen,
  message,
  onUndo,
  onDismiss,
  durationMs = 5000,
  toastKey,
}) {
  if (!isOpen) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-[calc(100vw-2.5rem)]"
    >
      <div className="relative flex items-center gap-3 overflow-hidden rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 text-white shadow-lg">
        <p className="text-sm font-medium text-white">{message}</p>

        <button
          type="button"
          onClick={onUndo}
          className="shrink-0 rounded bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100"
        >
          Undo
        </button>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="shrink-0 rounded p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-800">
          <div
            key={toastKey}
            className="h-full origin-left bg-blue-500"
            style={{
              animation: `undo-toast-countdown ${durationMs}ms linear forwards`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
