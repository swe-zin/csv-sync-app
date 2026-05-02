import { io, Socket } from 'socket.io-client';
import { apiBase } from './api';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (socket) return socket;
  socket = io(apiBase, { transports: ['websocket', 'polling'], autoConnect: true });
  return socket;
}

export const SocketEvents = {
  RecordsChanged: 'records:changed',
  ConflictNew: 'conflicts:new',
  ConflictResolved: 'conflicts:resolved',
  ConflictBulkResolved: 'conflicts:bulk-resolved',
} as const;
