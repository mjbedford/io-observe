import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { RegistryService } from '../services/RegistryService.js';

export function createApiRouter(registry: RegistryService): Router {
  const router = Router();

  const statusQuerySchema = z.object({
    status: z.enum(['NEW', 'APPROVED', 'IGNORED', 'ALL']).optional().default('ALL'),
  });

  const eventSchema = z.object({
    ts: z.number(),
    type: z.string(),
    payload: z.record(z.any()).default({}),
    sourceApp: z.string().optional(),
    topicName: z.string().optional(),
  });

  // POST /api/events — ingest context events from external sources
  router.post('/events', (req: Request, res: Response) => {
    const parsed = eventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.format() });
    }
    registry.handleEvent(parsed.data);
    res.json({ success: true });
  });

  // GET /api/health
  router.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: Date.now() });
  });

  // GET /api/context-types
  router.get('/context-types', (req: Request, res: Response) => {
    const parsed = statusQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.format() });
    }
    const types = registry.getContextTypes(parsed.data.status);
    res.json(types);
  });

  // POST /api/context-types/:type/approve  (must be before the GET catch-all)
  router.post('/context-types/:type/approve', (req: Request, res: Response) => {
    const type = decodeURIComponent(req.params.type);
    const ok = registry.approveType(type);
    if (!ok) {
      return res.status(404).json({ error: `Context type '${type}' not found` });
    }
    res.json({ success: true, type, status: 'APPROVED' });
  });

  // POST /api/context-types/:type/unapprove
  router.post('/context-types/:type/unapprove', (req: Request, res: Response) => {
    const type = decodeURIComponent(req.params.type);
    const ok = registry.unapproveType(type);
    if (!ok) {
      return res.status(404).json({ error: `Context type '${type}' not found or not approved` });
    }
    res.json({ success: true, type, status: 'NEW' });
  });

  // POST /api/context-types/:type/ignore
  router.post('/context-types/:type/ignore', (req: Request, res: Response) => {
    const type = decodeURIComponent(req.params.type);
    const ok = registry.ignoreType(type);
    if (!ok) {
      return res.status(404).json({ error: `Context type '${type}' not found` });
    }
    res.json({ success: true, type, status: 'IGNORED' });
  });

  // GET /api/context-types/:type/schemas
  router.get('/context-types/:type/schemas', (req: Request, res: Response) => {
    const type = decodeURIComponent(req.params.type);
    const versions = registry.getSchemaVersions(type);
    res.json(versions);
  });

  // GET /api/context-types/:type  (catch-all for type with dots)
  router.get('/context-types/:type', (req: Request, res: Response) => {
    const type = decodeURIComponent(req.params.type);
    const result = registry.getContextType(type);
    if (!result) {
      return res.status(404).json({ error: `Context type '${type}' not found` });
    }
    res.json(result);
  });

  return router;
}
