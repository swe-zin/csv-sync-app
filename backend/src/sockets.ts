import { Server as HttpServer } from 'http';
import { Server as IoServer } from 'socket.io';

let io: IoServer | null = null;

export function initSockets(server: HttpServer, corsOrigin: string): IoServer {
  io = new IoServer(server, {
    cors: { origin: corsOrigin, methods: ['GET', 'POST'] },
  });

  io.on('connection', (socket) => {
    console.log(`[socket] connected: ${socket.id}`);
    socket.on('disconnect', () => console.log(`[socket] disconnected: ${socket.id}`));
  });

  return io;
}

export function emit(event: string, payload: unknown): void {
  if (io) io.emit(event, payload);
}

export const Events = {
  RecordsChanged: 'records:changed',
  ConflictNew: 'conflicts:new',
  ConflictResolved: 'conflicts:resolved',
  ConflictBulkResolved: 'conflicts:bulk-resolved',
  UploadProgress: 'upload:progress',
} as const;
