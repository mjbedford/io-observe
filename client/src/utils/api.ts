import { ContextTypeRegistry, ContextTypeDetail, SchemaVersion } from '../types';

const BASE = '/api';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, init);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API error ${res.status}: ${body}`);
  }
  return res.json();
}

export function getContextTypes(status?: string): Promise<ContextTypeRegistry[]> {
  const qs = status ? `?status=${status}` : '';
  return fetchJson(`/context-types${qs}`);
}

export function getContextType(type: string): Promise<ContextTypeDetail> {
  return fetchJson(`/context-types/${encodeURIComponent(type)}`);
}

export function approveContextType(type: string): Promise<{ success: boolean }> {
  return fetchJson(`/context-types/${encodeURIComponent(type)}/approve`, { method: 'POST' });
}

export function unapproveContextType(type: string): Promise<{ success: boolean }> {
  return fetchJson(`/context-types/${encodeURIComponent(type)}/unapprove`, { method: 'POST' });
}

export function ignoreContextType(type: string): Promise<{ success: boolean }> {
  return fetchJson(`/context-types/${encodeURIComponent(type)}/ignore`, { method: 'POST' });
}

export function getSchemaVersions(type: string): Promise<SchemaVersion[]> {
  return fetchJson(`/context-types/${encodeURIComponent(type)}/schemas`);
}

export function postContextEvent(event: {
  ts: number;
  type: string;
  payload: unknown;
  sourceApp?: string;
  topicName?: string;
}): Promise<{ success: boolean }> {
  return fetchJson('/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event),
  });
}
