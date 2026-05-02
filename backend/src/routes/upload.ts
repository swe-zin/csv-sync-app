import { Router } from 'express';
import multer from 'multer';
import { parseCsv, recordsEqual } from '../services/csvService';
import { getRecordsByIds, insertRecords } from '../services/recordService';
import { createConflict } from '../services/conflictService';
import { emit, Events } from '../sockets';
import { ConflictRow, CsvRecord } from '../types';

export const uploadRouter = Router();

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ok =
      file.mimetype === 'text/csv' ||
      file.mimetype === 'application/vnd.ms-excel' ||
      file.mimetype === 'application/octet-stream' ||
      file.originalname.toLowerCase().endsWith('.csv');
    if (!ok) return cb(new Error('Only CSV files are accepted'));
    cb(null, true);
  },
});

uploadRouter.post('/', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return res.status(status).json({ error: err.message });
    }
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'file is required' });

    const uploader = (req.body?.uploader as string) || 'anonymous';
    const { records, errors } = parseCsv(req.file.buffer);

    if (records.length === 0) {
      return res.status(400).json({
        error: 'No valid rows found in CSV',
        invalidRows: errors,
      });
    }

    const ids = records.map((r) => r.id);
    const existing = await getRecordsByIds(ids);

    const toInsert: CsvRecord[] = [];
    const conflicts: ConflictRow[] = [];
    let unchanged = 0;

    for (const rec of records) {
      const existingRec = existing.get(rec.id);
      if (!existingRec) {
        toInsert.push(rec);
      } else if (recordsEqual(existingRec, rec)) {
        unchanged++;
      } else {
        const c = await createConflict(rec.id, existingRec, rec, uploader);
        conflicts.push(c);
      }
    }

    if (toInsert.length > 0) {
      await insertRecords(toInsert);
      emit(Events.RecordsChanged, {
        reason: 'inserted',
        count: toInsert.length,
        ids: toInsert.map((r) => r.id),
        uploader,
      });
    }

    for (const c of conflicts) {
      emit(Events.ConflictNew, { conflict: c, uploader });
    }

    res.json({
      totalRows: records.length + errors.length,
      validRows: records.length,
      invalidRows: errors,
      inserted: toInsert.length,
      unchanged,
      conflicts: conflicts.length,
      conflictsList: conflicts,
    });
  } catch (err: any) {
    console.error('upload error:', err);
    res.status(400).json({ error: err.message || 'Upload failed' });
  }
});
