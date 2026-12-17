import { useCallback, useEffect, useRef, useState } from 'react';

export function useDeferredDelete({ onCommit, onRestore, onError, durationMs = 5000 }) {
  const [pendingToast, setPendingToast] = useState(null);

  const pendingRef = useRef(null);
  const timerRef = useRef(null);
  const counterRef = useRef(0);
  const isMountedRef = useRef(true);

  const onCommitRef = useRef(onCommit);
  const onRestoreRef = useRef(onRestore);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onCommitRef.current = onCommit;
    onRestoreRef.current = onRestore;
    onErrorRef.current = onError;
  }, [onCommit, onRestore, onError]);

  const commitEntry = useCallback(async (entry) => {
    if (!entry) return;
    try {
      await onCommitRef.current(entry);
    } catch (err) {
      if (isMountedRef.current) {
        onRestoreRef.current?.(entry);
        onErrorRef.current?.(err?.message || 'Unable to delete item.');
      }
    }
  }, []);

  const flushPending = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const entry = pendingRef.current;
    if (!entry) return;
    pendingRef.current = null;
    if (isMountedRef.current) {
      setPendingToast(null);
    }
    void commitEntry(entry);
  }, [commitEntry]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const pending = pendingRef.current;
      if (pending) {
        pendingRef.current = null;
        void onCommitRef.current(pending).catch(() => {});
      }
    };
  }, []);

  const scheduleDelete = useCallback(
    (entry) => {
      if (pendingRef.current) {
        flushPending();
      }
      counterRef.current += 1;
      const nextEntry = { ...entry, toastKey: counterRef.current };
      pendingRef.current = nextEntry;
      setPendingToast(nextEntry);
      timerRef.current = setTimeout(() => {
        flushPending();
      }, durationMs);
    },
    [durationMs, flushPending]
  );

  const undoDelete = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const entry = pendingRef.current;
    if (!entry) return;
    pendingRef.current = null;
    setPendingToast(null);
    onRestoreRef.current?.(entry);
  }, []);

  return {
    pendingToast,
    scheduleDelete,
    undoDelete,
    dismissToast: flushPending,
  };
}
