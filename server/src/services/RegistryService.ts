import Database from 'better-sqlite3';
import {
  ObservedContextEvent,
  ContextTypeRegistry,
  ContextSample,
  ContextSchemaVersion,
  AppConfig,
  SchemaNode,
  WsEvent,
} from '../types/index.js';
import {
  inferSchema,
  computeSchemaHash,
  computeSchemaDiff,
  diffSummary,
} from './SchemaInference.js';

export class RegistryService {
  private db: Database.Database;
  private config: AppConfig;
  private broadcastFn: ((evt: WsEvent) => void) | null = null;
  private lastSchemaRecompute: Record<string, number> = {};

  constructor(dbPath: string, config: AppConfig) {
    this.config = config;
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.initTables();
  }

  setBroadcast(fn: (evt: WsEvent) => void): void {
    this.broadcastFn = fn;
  }

  private broadcast(evt: WsEvent): void {
    if (this.broadcastFn) this.broadcastFn(evt);
  }

  private initTables(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS context_type_registry (
        type TEXT PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'NEW',
        first_seen_ts INTEGER NOT NULL,
        last_seen_ts INTEGER NOT NULL,
        seen_count INTEGER NOT NULL DEFAULT 1,
        last_schema_hash TEXT,
        schema_version INTEGER NOT NULL DEFAULT 0,
        source_apps_json TEXT NOT NULL DEFAULT '[]'
      );

      CREATE TABLE IF NOT EXISTS context_samples (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        ts INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        source_app TEXT,
        schema_hash TEXT
      );

      CREATE TABLE IF NOT EXISTS context_schema_versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        schema_version INTEGER NOT NULL,
        schema_hash TEXT NOT NULL,
        schema_json TEXT NOT NULL,
        diff_from_prev_json TEXT,
        created_ts INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS observed_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        ts INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        source_app TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_samples_type ON context_samples(type);
      CREATE INDEX IF NOT EXISTS idx_schema_versions_type ON context_schema_versions(type);
      CREATE INDEX IF NOT EXISTS idx_observed_events_type ON observed_events(type);
    `);
  }

  handleEvent(evt: ObservedContextEvent): void {
    // Ignore system contexts
    if (evt.type.startsWith('_')) return;
    if (evt.topicName && evt.topicName.startsWith('_')) return;

    const existing = this.db.prepare('SELECT * FROM context_type_registry WHERE type = ?').get(evt.type) as ContextTypeRegistry | undefined;

    if (!existing) {
      // New type
      const sourceApps = evt.sourceApp ? [evt.sourceApp] : [];
      this.db.prepare(`
        INSERT INTO context_type_registry (type, status, first_seen_ts, last_seen_ts, seen_count, schema_version, source_apps_json)
        VALUES (?, 'NEW', ?, ?, 1, 0, ?)
      `).run(evt.type, evt.ts, evt.ts, JSON.stringify(sourceApps));

      this.storeSample(evt);
      this.recomputeSchema(evt.type);

      this.broadcast({
        event: 'registry:newType',
        data: { type: evt.type, firstSeenTs: evt.ts },
      });
      this.broadcastCounts();
    } else {
      // Existing type
      const sourceApps: string[] = JSON.parse(existing.source_apps_json);
      if (evt.sourceApp && !sourceApps.includes(evt.sourceApp)) {
        sourceApps.push(evt.sourceApp);
      }

      this.db.prepare(`
        UPDATE context_type_registry
        SET last_seen_ts = ?, seen_count = seen_count + 1, source_apps_json = ?
        WHERE type = ?
      `).run(evt.ts, JSON.stringify(sourceApps), evt.type);

      // Store sample for NEW or APPROVED
      if (existing.status === 'NEW' || existing.status === 'APPROVED') {
        this.storeSample(evt);

        // Store observed event for APPROVED
        if (existing.status === 'APPROVED') {
          this.db.prepare(`
            INSERT INTO observed_events (type, ts, payload_json, source_app)
            VALUES (?, ?, ?, ?)
          `).run(evt.type, evt.ts, JSON.stringify(evt.payload), evt.sourceApp || null);
        }

        this.maybeRecomputeSchema(evt.type);
      }
    }
  }

  private storeSample(evt: ObservedContextEvent): void {
    this.db.prepare(`
      INSERT INTO context_samples (type, ts, payload_json, source_app)
      VALUES (?, ?, ?, ?)
    `).run(evt.type, evt.ts, JSON.stringify(evt.payload), evt.sourceApp || null);

    // Bounded: delete oldest beyond limit
    this.db.prepare(`
      DELETE FROM context_samples
      WHERE type = ? AND id NOT IN (
        SELECT id FROM context_samples WHERE type = ? ORDER BY ts DESC LIMIT ?
      )
    `).run(evt.type, evt.type, this.config.sampleLimitPerType);
  }

  private maybeRecomputeSchema(type: string): void {
    const now = Date.now();
    const last = this.lastSchemaRecompute[type] || 0;
    if (now - last >= this.config.schemaRecomputeMinIntervalMs) {
      this.recomputeSchema(type);
    }
  }

  private recomputeSchema(type: string): void {
    this.lastSchemaRecompute[type] = Date.now();

    const samples = this.db.prepare(
      'SELECT payload_json FROM context_samples WHERE type = ? ORDER BY ts DESC LIMIT ?'
    ).all(type, this.config.sampleLimitPerType) as { payload_json: string }[];

    if (samples.length === 0) return;

    const payloads = samples.map((s) => {
      try { return JSON.parse(s.payload_json); } catch { return null; }
    }).filter((p) => p !== null);

    const schema = inferSchema(payloads, this.config.requiredFieldThreshold);
    if (!schema) return;

    const hash = computeSchemaHash(schema);
    const registry = this.db.prepare('SELECT * FROM context_type_registry WHERE type = ?').get(type) as ContextTypeRegistry;

    if (registry.last_schema_hash !== hash) {
      // Schema changed
      const prevSchemaVersion = this.db.prepare(
        'SELECT schema_json FROM context_schema_versions WHERE type = ? ORDER BY schema_version DESC LIMIT 1'
      ).get(type) as { schema_json: string } | undefined;

      const prevSchema: SchemaNode | null = prevSchemaVersion
        ? JSON.parse(prevSchemaVersion.schema_json)
        : null;

      const diff = computeSchemaDiff(prevSchema, schema);
      const newVersion = registry.schema_version + 1;

      this.db.prepare(`
        INSERT INTO context_schema_versions (type, schema_version, schema_hash, schema_json, diff_from_prev_json, created_ts)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(type, newVersion, hash, JSON.stringify(schema), JSON.stringify(diff), Date.now());

      this.db.prepare(`
        UPDATE context_type_registry SET last_schema_hash = ?, schema_version = ? WHERE type = ?
      `).run(hash, newVersion, type);

      // Update sample hashes
      this.db.prepare(`
        UPDATE context_samples SET schema_hash = ? WHERE type = ? AND schema_hash IS NULL
      `).run(hash, type);

      if (newVersion > 1) {
        const summary = diffSummary(diff);
        this.broadcast({
          event: 'registry:schemaChanged',
          data: { type, schemaVersion: newVersion, diffSummary: summary },
        });
      }
    }
  }

  // Public API methods
  getContextTypes(status?: string): ContextTypeRegistry[] {
    if (status && status !== 'ALL') {
      return this.db.prepare('SELECT * FROM context_type_registry WHERE status = ? ORDER BY last_seen_ts DESC')
        .all(status) as ContextTypeRegistry[];
    }
    return this.db.prepare('SELECT * FROM context_type_registry ORDER BY last_seen_ts DESC')
      .all() as ContextTypeRegistry[];
  }

  getContextType(type: string): (ContextTypeRegistry & { latestSchema: any; samples: ContextSample[] }) | null {
    const registry = this.db.prepare('SELECT * FROM context_type_registry WHERE type = ?')
      .get(type) as ContextTypeRegistry | undefined;
    if (!registry) return null;

    const latestSchemaRow = this.db.prepare(
      'SELECT schema_json FROM context_schema_versions WHERE type = ? ORDER BY schema_version DESC LIMIT 1'
    ).get(type) as { schema_json: string } | undefined;

    const samples = this.db.prepare(
      'SELECT * FROM context_samples WHERE type = ? ORDER BY ts DESC LIMIT ?'
    ).all(type, this.config.sampleLimitPerType) as ContextSample[];

    return {
      ...registry,
      latestSchema: latestSchemaRow ? JSON.parse(latestSchemaRow.schema_json) : null,
      samples,
    };
  }

  approveType(type: string): boolean {
    const result = this.db.prepare(
      'UPDATE context_type_registry SET status = ? WHERE type = ?'
    ).run('APPROVED', type);
    if (result.changes > 0) {
      this.broadcastCounts();
      return true;
    }
    return false;
  }

  unapproveType(type: string): boolean {
    const result = this.db.prepare(
      'UPDATE context_type_registry SET status = ? WHERE type = ? AND status = ?'
    ).run('NEW', type, 'APPROVED');
    if (result.changes > 0) {
      this.broadcastCounts();
      return true;
    }
    return false;
  }

  ignoreType(type: string): boolean {
    const result = this.db.prepare(
      'UPDATE context_type_registry SET status = ? WHERE type = ?'
    ).run('IGNORED', type);
    if (result.changes > 0) {
      this.broadcastCounts();
      return true;
    }
    return false;
  }

  getSchemaVersions(type: string): ContextSchemaVersion[] {
    return this.db.prepare(
      'SELECT * FROM context_schema_versions WHERE type = ? ORDER BY schema_version DESC'
    ).all(type) as ContextSchemaVersion[];
  }

  getCounts(): { newCount: number; approvedCount: number; ignoredCount: number } {
    const counts = this.db.prepare(`
      SELECT status, COUNT(*) as count FROM context_type_registry GROUP BY status
    `).all() as { status: string; count: number }[];

    const result = { newCount: 0, approvedCount: 0, ignoredCount: 0 };
    for (const row of counts) {
      if (row.status === 'NEW') result.newCount = row.count;
      else if (row.status === 'APPROVED') result.approvedCount = row.count;
      else if (row.status === 'IGNORED') result.ignoredCount = row.count;
    }
    return result;
  }

  private broadcastCounts(): void {
    this.broadcast({ event: 'registry:counts', data: this.getCounts() });
  }

  close(): void {
    this.db.close();
  }
}
