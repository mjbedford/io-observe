# io-observe

Configurable FDC3 context discovery and monitoring system for io.Connect / FDC3 environments.

## Features

- **Dynamic context discovery**: Automatically discovers context types as they are published
- **System context filtering**: Ignores contexts with types starting with `_`
- **Schema inference**: Infers JSON schemas from observed payloads, detects schema changes
- **Approve/Ignore workflow**: New types appear as notifications; users can approve or ignore
- **Live updates**: WebSocket-driven real-time badge counts and schema change alerts
- **Adapter pattern**: Mock adapter for dev, swappable to real io.Connect adapter

## Quick Start

### Server

```bash
cd server
npm install
npm run dev
```

Server runs on http://localhost:3001

### Client

```bash
cd client
npm install
npm run dev
```

Client runs on http://localhost:5173 (proxies API calls to server)

## Architecture

```
io-observe/
├── server/           # Node.js + TypeScript + Express + WebSocket + SQLite
│   ├── src/
│   │   ├── adapters/    # Mock and Real adapter implementations
│   │   ├── services/    # RegistryService, SchemaInference
│   │   ├── routes/      # Express REST API
│   │   └── types/       # Shared TypeScript types
│   ├── config.json      # Runtime configuration
│   └── data/            # SQLite database (auto-created)
├── client/           # React + TypeScript + MUI + Vite
│   └── src/
│       ├── components/  # JsonViewer, SchemaTreeView, NewContextDrawer
│       ├── pages/       # ObservedPage, InspectorPage
│       ├── hooks/       # useWebSocket
│       └── utils/       # API client
└── contextSchemas/   # Seed FDC3 context examples
```

## Configuration

Edit `server/config.json`:

| Key | Default | Description |
|-----|---------|-------------|
| sampleLimitPerType | 20 | Max samples stored per context type |
| requiredFieldThreshold | 0.9 | % of samples a field must appear in to be "required" |
| schemaRecomputeMinIntervalMs | 2000 | Min interval between schema recomputes |
| port | 3001 | Server port |

## API Endpoints

- `GET /api/context-types?status=NEW|APPROVED|IGNORED|ALL`
- `GET /api/context-types/:type`
- `POST /api/context-types/:type/approve`
- `POST /api/context-types/:type/ignore`
- `GET /api/context-types/:type/schemas`
- `GET /api/health`
