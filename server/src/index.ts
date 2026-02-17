import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import * as path from 'path';
import * as fs from 'fs';
import { AppConfig, WsEvent } from './types/index.js';
import { RegistryService } from './services/RegistryService.js';
import { MockFdc3Adapter } from './adapters/MockFdc3Adapter.js';
import { createApiRouter } from './routes/api.js';

// Load config
const configPath = path.resolve(__dirname, '../config.json');
const config: AppConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

// Ensure data directory exists
const dataDir = path.resolve(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize services
const dbPath = path.resolve(dataDir, 'app.db');
const registry = new RegistryService(dbPath, config);

// Express app
const app = express();
app.use(cors());
app.use(express.json());

// API routes
app.use('/api', createApiRouter(registry));

// HTTP server
const server = createServer(app);

// WebSocket server
const wss = new WebSocketServer({ server });
const clients = new Set<WebSocket>();

wss.on('connection', (ws) => {
  clients.add(ws);

  // Send initial counts
  const counts = registry.getCounts();
  ws.send(JSON.stringify({ event: 'registry:counts', data: counts }));

  ws.on('close', () => {
    clients.delete(ws);
  });
});

function broadcast(evt: WsEvent): void {
  const msg = JSON.stringify(evt);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  }
}

registry.setBroadcast(broadcast);

// Start adapter (conditionally)
let adapter: MockFdc3Adapter | null = null;

if (config.mockAdapter !== false) {
  adapter = new MockFdc3Adapter(config);
  adapter.start((evt) => {
    registry.handleEvent(evt);
  }).then(() => {
    console.log('Mock FDC3 adapter started');
  });
} else {
  console.log('Mock adapter disabled — expecting events via POST /api/events');
}

// Start server
server.listen(config.port, () => {
  console.log(`io-observe server running on http://localhost:${config.port}`);
  console.log(`WebSocket available on ws://localhost:${config.port}`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down...');
  if (adapter) await adapter.stop();
  registry.close();
  server.close();
  process.exit(0);
});
