import { createServer } from 'node:http';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

/**
 * Point d'entrée universel.
 *
 * - Vercel détecte l'export par défaut de `index.js` et exécute l'application
 *   Express comme une Vercel Function (aucun `app.listen` en production).
 * - En local, un serveur HTTP classique est démarré avec arrêt propre.
 */
export default app;

const isVercel = Boolean(process.env.VERCEL);

if (!isVercel) {
  const server = createServer(app);

  async function start() {
    try {
      await connectDB();
      server.listen(env.port, () => {
        console.log(`🚀 Smart Parking API: http://localhost:${env.port}`);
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
