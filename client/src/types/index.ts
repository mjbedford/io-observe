export type ContextTypeStatus = 'NEW' | 'APPROVED' | 'IGNORED';

export interface ContextTypeRegistry {
  type: string;
  status: ContextTypeStatus;
  first_seen_ts: number;
  last_seen_ts: number;
  seen_count: number;
  last_schema_hash: string | null;
  schema_version: number;
  source_apps_json: string;
}

export interface ContextSample {
  id: number;
  type: string;
  ts: number;
  payload_json: string;
  source_app: string | null;
  schema_hash: string | null;
}

export interface ContextTypeDetail extends ContextTypeRegistry {
  latestSchema: any;
  samples: ContextSample[];
}

export interface SchemaVersion {
  id: number;
  type: string;
  schema_version: number;
  schema_hash: string;
  schema_json: string;
  diff_from_prev_json: string | null;
  created_ts: number;
}

export interface WsEvent {
  event: string;
  data: any;
}

export interface RegistryCounts {
  newCount: number;
  approvedCount: number;
  ignoredCount: number;
}
