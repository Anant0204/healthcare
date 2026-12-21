import { Server } from 'socket.io';
import { corsOptions, isOriginAllowed } from '../config/cors.js';
import { getPrismaClient } from '../config/prisma.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { forumTopicParamSchema } from '../validators/forumValidators.js';
import { canAccessTopic } from '../services/forumService.js';

const topicRoom = (topicId) => `forum:topic:${topicId}`;
const userRoom = (userId) => `user:${userId}`;

/**
 * Attaches the forum's live updates to the HTTP server. Sockets only deliver events:
 * all writes go through the REST API, which saves first and then broadcasts.
 */
export function attachForumSocket(httpServer, app) {
  const io = new Server(httpServer, {
    cors: { origin: corsOptions.origin, credentials: true },
    // CORS headers do not protect WebSocket upgrades, so the allowlist is also checked here.
    allowRequest: (req, callback) => callback(null, isOriginAllowed(req.headers.origin)),
    maxHttpBufferSize: 10_000,
  });

  io.use(async (socket, next) => {
    try {
      const decoded = verifyAccessToken(socket.handshake.auth?.token);
      const prisma = app.locals.prisma || getPrismaClient();
      const user = await prisma.user.findUnique({
        where: { id: decoded.sub },
        select: {
          isActive: true,
          staffProfile: { select: { department: true } },
          role: {
            select: {
              permissions: {
                select: { permission: { select: { key: true } } },
              },
            },
          },
        },
      });
      if (!user?.isActive) return next(new Error('UNAUTHORIZED'));
      socket.data.userId = decoded.sub;
      socket.data.department = user.staffProfile?.department?.trim() || null;
      socket.data.permissions = (user.role?.permissions || []).map((rp) => rp.permission.key);
      socket.data.expiresAt = decoded.exp * 1000;
      return next();
    } catch {
      return next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(userRoom(socket.data.userId));

    // A socket must not outlive its access token; the client reconnects with a fresh one.
    const expiryTimer = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, socket.data.expiresAt - Date.now()) + 1000
    );
    socket.on('disconnect', () => clearTimeout(expiryTimer));

    socket.on('forum:join', async (topicId, ack) => {
      const parsed = forumTopicParamSchema.safeParse({ id: topicId });
      if (!parsed.success) {
        if (typeof ack === 'function') ack({ ok: false });
        return;
      }
      const prisma = app.locals.prisma || getPrismaClient();
      const topic = await prisma.forumTopic.findUnique({
        where: { id: parsed.data.id },
        select: { id: true, createdById: true, allowedDepartments: true },
      });
      const allowed =
        topic &&
        canAccessTopic(
          topic,
          { id: socket.data.userId, permissions: socket.data.permissions },
          socket.data.department
        );
      if (!allowed) {
        if (typeof ack === 'function') ack({ ok: false });
        return;
      }
      if (socket.data.topicRoom) socket.leave(socket.data.topicRoom);
      socket.data.topicRoom = topicRoom(parsed.data.id);
      socket.join(socket.data.topicRoom);
      if (typeof ack === 'function') ack({ ok: true });
    });
  });

  app.locals.io = io;
  return io;
}

/** Tells connected forum users who can access a topic about a change. */
export function broadcastTopic(io, topicId, topic) {
  if (!io) return;
  if (!topic || !topic.allowedDepartments?.length) {
    io.emit('forum:topic', { topicId, topic });
    return;
  }
  for (const [, socket] of io.sockets.sockets) {
    const allowed = canAccessTopic(
      topic,
      { id: socket.data.userId, permissions: socket.data.permissions },
      socket.data.department
    );
    if (allowed) {
      socket.emit('forum:topic', { topicId, topic });
    }
  }
}

export function broadcastMessageCreated(io, message) {
  io?.to(topicRoom(message.topicId)).emit('forum:message', message);
}

export function broadcastMessageDeleted(io, { topicId, messageId }) {
  io?.to(topicRoom(topicId)).emit('forum:message-deleted', { topicId, messageId });
}

export function disconnectForumUser(io, userId) {
  io?.in(userRoom(userId)).disconnectSockets(true);
}
