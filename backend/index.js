import { createServer } from 'node:http';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { initSocket } from './config/socket.js';
import { sweepExpiredReservations } from './services/reservationService.js';

export default app;

const isVercel = Boolean(process.env.VERCEL);

if (!isVercel) {
  const server = createServer(app);
  initSocket(server);

  async function start() {
    try {
      await connectDB();
      // Periodic 15-second sweeper to auto-reject expired GPS no-show reservations and free spots
      const sweepTimer = setInterval(() => {
        sweepExpiredReservations().catch((err) => {
          console.error('GPS expiry sweep error:', err.message);
        });
      }, 15_000);
      sweepTimer.unref();

      server.listen(env.port, () => {
        console.log(`🚀 Smart Parking Casablanca API + Socket.IO: http://localhost:${env.port}`);
        console.log(`📚 Environment: ${env.nodeEnv}`);
      });
    } catch (error) {
      console.error('❌ Impossible de démarrer le serveur :', error.message);
      process.exit(1);
    }
  }

  async function shutdown(signal) {
    console.log(`\n🛑 ${signal} reçu, fermeture propre...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  start();
}
