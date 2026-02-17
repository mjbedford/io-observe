import { useEffect, useRef, useCallback, useState } from 'react';
import { WsEvent, RegistryCounts } from '../types';

type WsEventHandler = (evt: WsEvent) => void;

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const handlersRef = useRef<Set<WsEventHandler>>(new Set());
  const [counts, setCounts] = useState<RegistryCounts>({ newCount: 0, approvedCount: 0, ignoredCount: 0 });
  const [newTypes, setNewTypes] = useState<string[]>([]);
  const [schemaChanges, setSchemaChanges] = useState<{ type: string; schemaVersion: number; diffSummary: string }[]>([]);

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.hostname}:3001`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const evt: WsEvent = JSON.parse(event.data);

        if (evt.event === 'registry:counts') {
          setCounts(evt.data);
        } else if (evt.event === 'registry:newType') {
          setNewTypes((prev) => [evt.data.type, ...prev]);
        } else if (evt.event === 'registry:schemaChanged') {
          setSchemaChanges((prev) => [evt.data, ...prev.slice(0, 49)]);
        }

        for (const handler of handlersRef.current) {
          handler(evt);
        }
      } catch {
        // ignore parse errors
      }
    };

    ws.onclose = () => {
      // Reconnect after delay
      setTimeout(() => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
      }, 3000);
    };

    return () => {
      ws.close();
    };
  }, []);

  const subscribe = useCallback((handler: WsEventHandler) => {
    handlersRef.current.add(handler);
    return () => {
      handlersRef.current.delete(handler);
    };
  }, []);

  const clearNewType = useCallback((type: string) => {
    setNewTypes((prev) => prev.filter((t) => t !== type));
  }, []);

  const clearSchemaChange = useCallback((type: string) => {
    setSchemaChanges((prev) => prev.filter((s) => s.type !== type));
  }, []);

  return { counts, newTypes, schemaChanges, subscribe, clearNewType, clearSchemaChange };
}
