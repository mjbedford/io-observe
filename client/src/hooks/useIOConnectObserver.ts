import { useEffect, useRef, useCallback } from 'react';
import { postContextEvent } from '../utils/api';

// Try to import the hook — will fail gracefully outside io.Connect
let useIOConnect: ((callback: (io: any) => void | (() => void), deps?: any[]) => void) | null = null;

try {
  const hooks = await import('@interopio/react-hooks');
  useIOConnect = hooks.useIOConnect;
} catch {
  // Not available
}

const POLL_INTERVAL_MS = 5000;

export function useIOConnectObserver(): void {
  const subscribedRef = useRef<Set<string>>(new Set());
  const unsubFnsRef = useRef<Array<() => void>>([]);
  const ioRef = useRef<any>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const subscribeToContext = useCallback((io: any, contextName: string) => {
    if (subscribedRef.current.has(contextName)) return;
    if (contextName.startsWith('_')) return;

    subscribedRef.current.add(contextName);

    io.contexts.subscribe(contextName, (data: any, _delta: any, _removed: any, unsubscribe: () => void) => {
      unsubFnsRef.current.push(unsubscribe);

      if (!data || Object.keys(data).length === 0) return;

      const contextType = data.type || contextName;

      postContextEvent({
        ts: Date.now(),
        type: contextType,
        payload: data,
        sourceApp: 'io.Connect',
        topicName: contextName,
      }).catch((err) => {
        console.warn('[io-observe] Failed to post context event:', err);
      });
    });
  }, []);

  const pollContexts = useCallback(async (io: any) => {
    try {
      const names: string[] = await io.contexts.all();
      for (const name of names) {
        subscribeToContext(io, name);
      }
    } catch (err) {
      console.warn('[io-observe] Failed to poll contexts:', err);
    }
  }, [subscribeToContext]);

  // Use the io.Connect hook if available
  if (useIOConnect) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useIOConnect((io: any) => {
      ioRef.current = io;
    }, []);
  }

  useEffect(() => {
    if (!ioRef.current) return;

    const io = ioRef.current;

    // Initial poll
    pollContexts(io);

    // Periodic poll for new context names
    pollTimerRef.current = setInterval(() => pollContexts(io), POLL_INTERVAL_MS);

    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      for (const unsub of unsubFnsRef.current) {
        try { unsub(); } catch { /* ignore */ }
      }
      unsubFnsRef.current = [];
      subscribedRef.current.clear();
    };
  }, [pollContexts]);
}
