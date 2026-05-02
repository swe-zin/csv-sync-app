import { Router } from 'express';
import { listRecords, clearAll } from '../services/recordService';
import { emit, Events } from '../sockets';

export const recordsRouter = Router();

recordsRouter.get('/', async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 20;
    const search = (req.query.search as string) || '';
    const result = await listRecords(page, pageSize, search);
    res.json(result);
  } catch (err: any) {
    console.error('listRecords error:', err);
    res.status(500).json({ error: err.message || 'Failed to list records' });
  }
});

recordsRouter.delete('/', async (_req, res) => {
  try {
    await clearAll();
    emit(Events.RecordsChanged, { reason: 'cleared' });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to clear' });
  }
});
