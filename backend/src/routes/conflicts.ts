import { Router } from 'express';
import {
  getConflict,
  listOpenConflicts,
  resolveConflict,
  resolveConflictsBulk,
} from '../services/conflictService';
import { emit, Events } from '../sockets';
import { ResolutionChoice } from '../types';

export const conflictsRouter = Router();

conflictsRouter.get('/', async (req, res) => {
  try {
    const owner = (req.query.owner as string) || undefined;
    const list = await listOpenConflicts(owner);
    res.json({ data: list });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to list conflicts' });
  }
});

conflictsRouter.get('/:id', async (req, res) => {
  try {
    const c = await getConflict(req.params.id);
    if (!c) return res.status(404).json({ error: 'Not found' });
    res.json(c);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed' });
  }
});

conflictsRouter.post('/resolve-bulk', async (req, res) => {
  try {
    const { ids, choice, resolvedBy } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'ids must be a non-empty array of conflict ids' });
    }
    if (choice !== 'old' && choice !== 'new') {
      return res.status(400).json({ error: "choice must be 'old' or 'new'" });
    }

    const result = await resolveConflictsBulk(ids, choice, resolvedBy || 'anonymous');

    if (result.resolved.length > 0) {
      emit(Events.ConflictBulkResolved, {
        resolvedIds: result.resolved.map((r) => r.conflict.id),
        recordIds: result.resolved.map((r) => r.finalRecord.id),
        choice,
        resolvedBy: resolvedBy || 'anonymous',
      });
      emit(Events.RecordsChanged, {
        reason: 'bulk-resolved',
        ids: result.resolved.map((r) => r.finalRecord.id),
        count: result.resolved.length,
        uploader: resolvedBy || 'anonymous',
      });
    }

    res.json({
      resolved: result.resolved.length,
      failed: result.failed,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Bulk resolve failed' });
  }
});

conflictsRouter.post('/:id/resolve', async (req, res) => {
  try {
    const { choice, resolvedBy } = req.body || {};
    const valid: ResolutionChoice[] = ['old', 'new'];
    if (!valid.includes(choice)) {
      return res.status(400).json({ error: `choice must be one of ${valid.join(', ')}` });
    }

    const result = await resolveConflict(
      req.params.id,
      choice,
      resolvedBy || 'anonymous'
    );

    emit(Events.ConflictResolved, {
      conflict: result.conflict,
      finalRecord: result.finalRecord,
    });
    emit(Events.RecordsChanged, {
      reason: 'resolved',
      ids: [result.finalRecord.id],
    });

    res.json(result);
  } catch (err: any) {
    const status = /not found/i.test(err.message) ? 404 : 400;
    res.status(status).json({ error: err.message || 'Failed to resolve' });
  }
});
