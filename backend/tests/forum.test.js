import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { io as connectClient } from 'socket.io-client';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';
import { attachForumSocket } from '../src/realtime/forumSocket.js';
import { isAuthenticatedForumRequest } from '../src/middleware/forumRateLimit.js';
import { signAccessToken } from '../src/utils/jwt.js';

describe('Staff Forum (Live PostgreSQL + Socket.io)', () => {
  const suffix = randomUUID().slice(0, 8);
  const users = {};
  const tokens = {};
  const sockets = [];
  let prisma;
  let io;
  let baseUrl;

  async function api(path, { method = 'GET', token, body } = {}) {
    const res = await fetch(`${baseUrl}/api${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json() };
  }

  function openSocket(token, options = {}) {
    const socket = connectClient(baseUrl, {
      auth: { token },
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      ...options,
    });
    sockets.push(socket);
    return socket;
  }

  function once(socket, event) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 5000);
      socket.once(event, (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });
  }

  async function connected(token) {
    const socket = openSocket(token);
    await once(socket, 'connect');
    return socket;
  }

  async function newTopic(title = `Topic ${suffix}`) {
    const res = await api('/forum/topics', {
      method: 'POST',
      token: tokens.nurse,
      body: { title, body: 'Opening message' },
    });
    assert.equal(res.status, 201);
    return res.body.data.topic;
  }

  before(async () => {
    prisma = getPrismaClient();
    const roles = await prisma.role.findMany();
    const create = async (key, roleName) => {
      users[key] = await prisma.user.create({
        data: {
          email: `forum.${key}.${suffix}@example.test`,
          passwordHash: 'not-a-login',
          firstName: 'Forum',
          lastName: key,
          roleId: roles.find((r) => r.name === roleName).id,
        },
      });
      tokens[key] = signAccessToken({ sub: users[key].id });
    };
    await create('admin', 'ADMIN');
    await create('nurse', 'NURSE');
    await create('worker', 'CARE_WORKER');
    await create('leaver', 'CARE_WORKER');

    const server = http.createServer(app);
    io = attachForumSocket(server, app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    sockets.forEach((s) => s.disconnect());
    await io?.close();
    delete app.locals.io;
    const ids = Object.values(users).map((u) => u.id);
    await prisma.forumMessage.deleteMany({ where: { topic: { createdById: { in: ids } } } });
    await prisma.forumTopic.deleteMany({ where: { createdById: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await disconnectPrisma();
  });

  it('rejects REST access without a login', async () => {
    assert.equal((await api('/forum/topics')).status, 401);
    assert.equal((await api('/forum/topics', { token: 'bad' })).status, 401);
  });

  it('rejects sockets with a missing, invalid or expired token, or a disallowed origin', async () => {
    const expired = jwt.sign({ sub: users.nurse.id }, env.JWT_ACCESS_SECRET, {
      expiresIn: '-10s',
      issuer: 'beaumont-ridge-api',
      audience: 'beaumont-ridge-client',
    });
    for (const token of [undefined, 'bad', expired]) {
      const err = await once(openSocket(token), 'connect_error');
      assert.equal(err.message, 'UNAUTHORIZED');
    }
    const foreign = openSocket(tokens.nurse, { extraHeaders: { Origin: 'https://evil.example' } });
    await once(foreign, 'connect_error');
  });

  it('delivers topics, messages and deletes live between two users', async () => {
    const [nurse, worker] = await Promise.all([connected(tokens.nurse), connected(tokens.worker)]);

    const topicSeen = once(worker, 'forum:topic');
    const topic = await newTopic();
    assert.equal((await topicSeen).topic.id, topic.id);
    assert.equal(topic.replyCount, 0);

    await Promise.all([nurse, worker].map((s) => s.emitWithAck('forum:join', topic.id)));
    const messageSeen = once(nurse, 'forum:message');
    const countSeen = once(nurse, 'forum:topic');
    const sent = await api(`/forum/topics/${topic.id}/messages`, {
      method: 'POST',
      token: tokens.worker,
      body: { body: '  I can cover  ' },
    });
    assert.equal(sent.status, 201);
    const live = await messageSeen;
    assert.equal(live.id, sent.body.data.message.id);
    assert.equal(live.body, 'I can cover');
    assert.equal(live.author.role.name, 'CARE_WORKER');
    assert.equal('email' in live.author, false);
    assert.equal((await countSeen).topic.replyCount, 1);

    const deleteSeen = once(nurse, 'forum:message-deleted');
    const removed = await api(`/forum/messages/${live.id}`, { method: 'DELETE', token: tokens.worker });
    assert.equal(removed.status, 200);
    assert.deepEqual(await deleteSeen, { topicId: topic.id, messageId: live.id });

    const row = await prisma.forumMessage.findUnique({ where: { id: live.id } });
    assert.ok(row.deletedAt);
    assert.equal(row.deletedById, users.worker.id);
  });

  it('does not deliver messages from a topic the socket has not joined', async () => {
    const [joined, other] = [await newTopic('Joined topic'), await newTopic('Other topic')];
    const socket = await connected(tokens.worker);
    await socket.emitWithAck('forum:join', joined.id);
    const received = [];
    socket.on('forum:message', (m) => received.push(m.topicId));
    const seen = once(socket, 'forum:message');
    for (const topic of [other, joined]) {
      await api(`/forum/topics/${topic.id}/messages`, {
        method: 'POST',
        token: tokens.nurse,
        body: { body: 'Hello' },
      });
    }
    await seen;
    assert.deepEqual(received, [joined.id]);
    assert.deepEqual(await socket.emitWithAck('forum:join', 'not-a-uuid'), { ok: false });
  });

  it('lets only the author or an admin delete, and hides a topic once it is empty', async () => {
    const topic = await newTopic('Moderation topic');
    const path = `/forum/topics/${topic.id}/messages`;
    const first = (await api(path, { token: tokens.worker })).body.data.messages[0];

    const denied = await api(`/forum/messages/${first.id}`, { method: 'DELETE', token: tokens.worker });
    assert.equal(denied.status, 403);
    const allowed = await api(`/forum/messages/${first.id}`, { method: 'DELETE', token: tokens.admin });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.body.data.topicDeleted, true);
    const again = await api(`/forum/messages/${first.id}`, { method: 'DELETE', token: tokens.admin });
    assert.equal(again.status, 404);

    assert.equal((await api(path, { token: tokens.nurse })).status, 404);
    const reply = await api(path, { method: 'POST', token: tokens.nurse, body: { body: 'Late' } });
    assert.equal(reply.status, 404);
    const list = await api('/forum/topics?limit=50', { token: tokens.nurse });
    assert.equal(list.body.data.items.some((t) => t.id === topic.id), false);
  });

  it('pages messages without gaps or repeats, and orders topics by latest activity', async () => {
    const older = await newTopic('Older topic');
    await newTopic('Newer topic');
    const createdAt = new Date();
    // Identical timestamps exercise the id tie-break.
    await prisma.forumMessage.createMany({
      data: Array.from({ length: 5 }, (_, i) => ({
        topicId: older.id,
        authorId: users.nurse.id,
        body: `m${i}`,
        createdAt,
      })),
    });
    const ids = [];
    let before = '';
    for (;;) {
      const res = await api(`/forum/topics/${older.id}/messages?limit=2${before}`, { token: tokens.nurse });
      ids.unshift(...res.body.data.messages.map((m) => m.id));
      if (!res.body.data.hasMore) break;
      before = `&before=${ids[0]}`;
    }
    assert.equal(ids.length, 6);
    assert.equal(new Set(ids).size, 6);

    await api(`/forum/topics/${older.id}/messages`, {
      method: 'POST',
      token: tokens.nurse,
      body: { body: 'Bump' },
    });
    const list = await api('/forum/topics', { token: tokens.nurse });
    assert.equal(list.body.data.items[0].id, older.id);
  });

  it('validates input', async () => {
    const topic = await newTopic('Validation topic');
    const post = (body) =>
      api(`/forum/topics/${topic.id}/messages`, { method: 'POST', token: tokens.nurse, body: { body } });
    assert.equal((await post('   ')).status, 400);
    assert.equal((await post('x'.repeat(2001))).status, 400);
    assert.equal((await post('x'.repeat(2000))).status, 201);
    assert.equal((await api('/forum/topics/not-a-uuid/messages', { token: tokens.nurse })).status, 400);
  });

  it('cuts off live updates when an administrator deactivates the user', async () => {
    const socket = await connected(tokens.leaver);
    const dropped = once(socket, 'disconnect');
    const res = await api(`/users/${users.leaver.id}`, {
      method: 'PATCH',
      token: tokens.admin,
      body: { isActive: false },
    });
    assert.equal(res.status, 200);
    await dropped;
    const err = await once(openSocket(tokens.leaver), 'connect_error');
    assert.equal(err.message, 'UNAUTHORIZED');
  });

  it('disconnects a socket when its access token expires', async () => {
    const shortLived = jwt.sign({ sub: users.nurse.id }, env.JWT_ACCESS_SECRET, {
      expiresIn: '1s',
      issuer: 'beaumont-ridge-api',
      audience: 'beaumont-ridge-client',
    });
    const socket = await connected(shortLived);
    assert.equal(await once(socket, 'disconnect'), 'io server disconnect');
  });

  it('exempts only validly signed-in forum requests from the per-IP limit', () => {
    const check = (path, authorization) => isAuthenticatedForumRequest({ path, headers: { authorization } });
    const valid = `Bearer ${tokens.nurse}`;
    assert.equal(check('/forum/topics', valid), true);
    assert.equal(check('/forum/topics', 'Bearer bad'), false);
    assert.equal(check('/forum/topics', undefined), false);
    assert.equal(check('/forums', valid), false);
    assert.equal(check('/users', valid), false);
  });
});
