import { AppError } from '../utils/AppError.js';

const AUTHOR_SELECT = {
  select: { id: true, firstName: true, lastName: true, role: { select: { name: true } } },
};

const MESSAGE_SELECT = {
  id: true,
  topicId: true,
  body: true,
  createdAt: true,
  author: AUTHOR_SELECT,
};

const TOPIC_SELECT = {
  id: true,
  title: true,
  createdAt: true,
  lastActivityAt: true,
  createdBy: AUTHOR_SELECT,
  _count: { select: { messages: { where: { deletedAt: null } } } },
};

// A topic is visible while it has at least one message that has not been deleted.
const VISIBLE_TOPIC = { messages: { some: { deletedAt: null } } };

function requireDb(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }
}

function toTopic({ _count, ...topic }) {
  return { ...topic, replyCount: Math.max(0, _count.messages - 1) };
}

/** Returns the topic, or null when it does not exist or all its messages were deleted. */
export async function findVisibleTopic(id, prisma) {
  const topic = await prisma.forumTopic.findFirst({
    where: { id, ...VISIBLE_TOPIC },
    select: TOPIC_SELECT,
  });
  return topic ? toTopic(topic) : null;
}

async function requireVisibleTopic(id, prisma) {
  const topic = await findVisibleTopic(id, prisma);
  if (!topic) {
    throw new AppError('Forum topic not found.', 404, 'FORUM_TOPIC_NOT_FOUND');
  }
  return topic;
}

export async function listTopics({ page, limit }, prisma) {
  requireDb(prisma);
  const [items, total] = await Promise.all([
    prisma.forumTopic.findMany({
      where: VISIBLE_TOPIC,
      select: TOPIC_SELECT,
      orderBy: [{ lastActivityAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.forumTopic.count({ where: VISIBLE_TOPIC }),
  ]);

  return {
    items: items.map(toTopic),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createTopic({ title, body }, actorId, prisma) {
  requireDb(prisma);
  const topic = await prisma.forumTopic.create({
    data: { title, createdById: actorId, messages: { create: { body, authorId: actorId } } },
    select: TOPIC_SELECT,
  });
  return toTopic(topic);
}

/** Returns one page of messages, oldest first. Without `before` it is the newest page. */
export async function listMessages(topicId, { before, limit }, prisma) {
  requireDb(prisma);
  const topic = await requireVisibleTopic(topicId, prisma);

  let olderThan = {};
  if (before) {
    // The cursor may itself have been deleted since the client loaded it, so deletedAt is ignored here.
    const cursor = await prisma.forumMessage.findFirst({
      where: { id: before, topicId },
      select: { id: true, createdAt: true },
    });
    if (!cursor) {
      throw new AppError('Message not found in this topic.', 404, 'FORUM_MESSAGE_NOT_FOUND');
    }
    olderThan = {
      OR: [
        { createdAt: { lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, id: { lt: cursor.id } },
      ],
    };
  }

  const rows = await prisma.forumMessage.findMany({
    where: { topicId, deletedAt: null, ...olderThan },
    select: MESSAGE_SELECT,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });

  return { topic, messages: rows.slice(0, limit).reverse(), hasMore: rows.length > limit };
}

export async function createMessage(topicId, body, actorId, prisma) {
  requireDb(prisma);
  await requireVisibleTopic(topicId, prisma);

  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.forumMessage.create({
      data: { topicId, body, authorId: actorId },
      select: MESSAGE_SELECT,
    });
    await tx.forumTopic.update({
      where: { id: topicId },
      data: { lastActivityAt: created.createdAt },
    });
    return created;
  });

  return { message, topic: await findVisibleTopic(topicId, prisma) };
}

/** Soft-deletes a message. Authors can delete their own; user administrators can delete any. */
export async function deleteMessage(id, actor, prisma) {
  requireDb(prisma);
  const notFound = () => new AppError('Message not found.', 404, 'FORUM_MESSAGE_NOT_FOUND');

  const message = await prisma.forumMessage.findFirst({
    where: { id, deletedAt: null },
    select: { topicId: true, authorId: true },
  });
  if (!message) throw notFound();

  if (message.authorId !== actor.id && !actor.permissions.includes('users:manage')) {
    throw new AppError('You can only delete your own messages.', 403, 'FORBIDDEN');
  }

  const { count } = await prisma.forumMessage.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date(), deletedById: actor.id },
  });
  if (count === 0) throw notFound();

  return {
    deletedId: id,
    topicId: message.topicId,
    topic: await findVisibleTopic(message.topicId, prisma),
  };
}
