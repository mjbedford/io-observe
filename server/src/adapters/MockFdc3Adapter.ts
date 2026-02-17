import { Fdc3ContextAdapter, ObservedContextEvent, AppConfig } from '../types/index.js';
import * as fs from 'fs';
import * as path from 'path';

export class MockFdc3Adapter implements Fdc3ContextAdapter {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private contexts: any[] = [];
  private emitCount = 0;
  private config: AppConfig;

  constructor(config: AppConfig) {
    this.config = config;
  }

  async start(onEvent: (evt: ObservedContextEvent) => void): Promise<void> {
    // Load seed data
    const seedPath = path.resolve(__dirname, '../../../contextSchemas/fdc3-data-parts.json');
    try {
      const raw = fs.readFileSync(seedPath, 'utf-8');
      this.contexts = JSON.parse(raw);
    } catch (err) {
      console.warn('Could not load seed data from', seedPath, '- using built-in fallback');
      this.contexts = [
        { type: 'fdc3.instrument', name: 'Microsoft', id: { ticker: 'MSFT' } },
        { type: 'fdc3.contact', name: 'John Smith', id: { email: 'john@example.com' } },
        { type: 'fdc3.trade', name: 'Trade1', id: { myEMS: '12345' } },
      ];
    }

    this.running = true;
    this.scheduleNext(onEvent);
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private scheduleNext(onEvent: (evt: ObservedContextEvent) => void): void {
    if (!this.running) return;
    const delay = this.config.mockEmitIntervalMinMs +
      Math.random() * (this.config.mockEmitIntervalMaxMs - this.config.mockEmitIntervalMinMs);

    this.timer = setTimeout(() => {
      if (!this.running) return;
      const evt = this.generateEvent();
      onEvent(evt);
      this.scheduleNext(onEvent);
    }, delay);
  }

  private generateEvent(): ObservedContextEvent {
    this.emitCount++;
    const sourceApps = ['TradeApp', 'BlotterApp', 'ChartApp', 'OrderApp', 'PortfolioApp'];
    const sourceApp = sourceApps[Math.floor(Math.random() * sourceApps.length)];

    // Every 15th event: system context (should be ignored)
    if (this.emitCount % 15 === 0) {
      return {
        ts: Date.now(),
        type: '_system.heartbeat',
        payload: { status: 'alive', uptime: this.emitCount },
        sourceApp: 'SystemMonitor',
      };
    }

    // Every 8th event: proprietary context
    if (this.emitCount % 8 === 0) {
      return this.generateProprietaryContext(sourceApp);
    }

    // Normal FDC3 context from seed data
    const ctx = this.contexts[Math.floor(Math.random() * this.contexts.length)];
    return {
      ts: Date.now(),
      type: ctx.type,
      payload: { ...ctx },
      sourceApp,
    };
  }

  private generateProprietaryContext(sourceApp: string): ObservedContextEvent {
    const proprietaryTypes = ['org.example.superTrade', 'org.example.riskAlert', 'org.example.clientProfile'];
    const type = proprietaryTypes[Math.floor(Math.random() * proprietaryTypes.length)];

    let payload: any;
    if (type === 'org.example.superTrade') {
      payload = {
        type,
        tradeId: `T-${Math.floor(Math.random() * 10000)}`,
        instrument: { ticker: ['AAPL', 'MSFT', 'GOOG'][Math.floor(Math.random() * 3)] },
        quantity: Math.floor(Math.random() * 10000),
        price: +(Math.random() * 500 + 50).toFixed(2),
        side: Math.random() > 0.5 ? 'BUY' : 'SELL',
      };
      // After 20 emits, add extra fields to demonstrate schema change
      if (this.emitCount > 20) {
        payload.venue = 'XNAS';
        payload.settlementDate = new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0];
      }
      // After 40 emits, add another field
      if (this.emitCount > 40) {
        payload.counterparty = { name: 'Acme Corp', lei: 'ABCDEF1234567890' };
      }
    } else if (type === 'org.example.riskAlert') {
      payload = {
        type,
        alertId: `RA-${Math.floor(Math.random() * 1000)}`,
        severity: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'][Math.floor(Math.random() * 4)],
        message: 'Concentration limit exceeded',
        portfolio: `PF-${Math.floor(Math.random() * 100)}`,
      };
    } else {
      payload = {
        type,
        clientId: `C-${Math.floor(Math.random() * 500)}`,
        name: 'Jane Doe',
        tier: ['Gold', 'Platinum', 'Diamond'][Math.floor(Math.random() * 3)],
        aum: Math.floor(Math.random() * 10000000),
      };
    }

    return { ts: Date.now(), type, payload, sourceApp };
  }
}
