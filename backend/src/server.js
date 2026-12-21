import app from './app.js';
import { env } from './config/env.js';
import { disconnectPrisma } from './config/prisma.js';
import { attachForumSocket } from './realtime/forumSocket.js';

const server = app.listen(env.PORT, () => {
  console.log(`Beaumont Connect API running on port ${env.PORT} (${env.NODE_ENV})`);
});

const io = attachForumSocket(server, app);

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  // Closes open sockets as well as the HTTP server; server.close() alone would wait for them.
  io.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

