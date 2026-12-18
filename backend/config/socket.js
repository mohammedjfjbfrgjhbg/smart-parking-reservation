import { Server } from 'socket.io';
import { env } from './env.js';

let io = null;

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (env.nodeEnv === 'development') return true;
  if (env.clientUrls.includes(origin)) return true;
  try {
    const { hostname } = new URL(origin);
    if (env.allowVercelPreviews && /\.vercel\.app$/.test(hostname)) return true;
  } catch {
    return false;
  }
  return false;
}

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (isOriginAllowed(origin)) return callback(null, true);
        return callback(new Error('CORS origin not allowed for Socket.IO'));
      },
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    socket.on('join:parking', (parkingId) => {
      if (parkingId && typeof parkingId === 'string') {
        socket.join(`parking:${parkingId}`);
      }
    });

    socket.on('leave:parking', (parkingId) => {
      if (parkingId && typeof parkingId === 'string') {
        socket.leave(`parking:${parkingId}`);
      }
    });

    socket.on('join:user', (userId) => {
      if (userId && typeof userId === 'string') {
        socket.join(`user:${userId}`);
      }
    });

    socket.on('join:admin', () => {
      socket.join('admin');
    });
  });

  return io;
}

export function getIO() {
  return io;
}

/**
 * Safely emits real-time events when Socket.IO is initialized (no-op in unit/Supertest runs).
 */
export function emitRealtime(event, payload, rooms = []) {
  if (!io) return;
  if (!rooms.length) {
    io.emit(event, payload);
    return;
  }
  let target = io;
  for (const room of rooms) {
    target = target.to(room);
  }
  target.emit(event, payload);
}
