export type ObservedContextEvent = {
  ts: number;
  type: string;
  payload: any;
  sourceApp?: string;
  topicName?: string;
};

export interface Fdc3ContextAdapter {
  start(onEvent: (evt: ObservedContextEvent) => void): Promise<void>;
  stop(): Promise<void>;
}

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

export interface ContextSchemaVersion {
  id: number;
  type: string;
  schema_version: number;
  schema_hash: string;
  schema_json: string;
  diff_from_prev_json: string | null;
  created_ts: number;
}

export interface ObservedEvent {
  id: number;
  type: string;
  ts: number;
  payload_json: string;
  source_app: string | null;
}

// Schema inference types
export type SchemaNode =
  | { kind: 'primitive'; types: string[] }
  | { kind: 'object'; properties: Record<string, SchemaNode>; required: string[] }
  | { kind: 'array'; items: SchemaNode | null };

export interface SchemaDiff {
  addedPaths: string[];
  removedPaths: string[];
  changedTypePaths: string[];
}

export interface WsEvent {
  event: string;
  data: any;
}

export interface AppConfig {
  sampleLimitPerType: number;
  requiredFieldThreshold: number;
  schemaRecomputeMinIntervalMs: number;
  port: number;
  mockEmitIntervalMinMs: number;
  mockEmitIntervalMaxMs: number;
  mockAdapter?: boolean;
}
