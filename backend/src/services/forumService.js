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
  allowedDepartments: true,
  createdById: true,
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

export async function getUserDepartment(userId, prisma) {
  if (!userId) return null;
  const profile = await prisma.staffProfile.findUnique({
    where: { userId },
    select: { department: true },
  });
  return profile?.department?.trim() || null;
}

export function canAccessTopic(topic, actor, userDepartment) {
  const allowed = topic?.allowedDepartments || [];
  if (allowed.length === 0) return true;
  if (actor?.permissions?.includes('users:manage')) return true;
  const creatorId = topic.createdById || topic.createdBy?.id;
  if (creatorId && actor?.id && creatorId === actor.id) return true;
  if (!userDepartment) return false;
  const deptLower = userDepartment.toLowerCase();
  return allowed.some((d) => d.trim().toLowerCase() === deptLower);
}

export async function listForumDepartments(prisma) {
  requireDb(prisma);
  const rows = await prisma.staffProfile.findMany({
    where: { department: { not: null } },
    select: { department: true },
    distinct: ['department'],
    orderBy: { department: 'asc' },
  });
  return rows.map((r) => r.department?.trim()).filter(Boolean);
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

async function requireVisibleTopic(id, actor, prisma) {
  const topic = await findVisibleTopic(id, prisma);
  if (!topic) {
    throw new AppError('Forum topic not found.', 404, 'FORUM_TOPIC_NOT_FOUND');
  }
  const userDepartment = await getUserDepartment(actor?.id, prisma);
  if (!canAccessTopic(topic, actor, userDepartment)) {
    throw new AppError('You do not have access to this forum topic.', 403, 'FORBIDDEN');
  }
  return topic;
}

export async function listTopics({ page, limit }, actor, prisma) {
  requireDb(prisma);
  const isModerator = actor?.permissions?.includes('users:manage');
  let where = VISIBLE_TOPIC;

  if (!isModerator) {
    const userDepartment = await getUserDepartment(actor?.id, prisma);
    where = {
      ...VISIBLE_TOPIC,
      OR: [
        { allowedDepartments: { isEmpty: true } },
        ...(actor?.id ? [{ createdById: actor.id }] : []),
        ...(userDepartment ? [{ allowedDepartments: { has: userDepartment } }] : []),
      ],
    };
  }

  const [items, total] = await Promise.all([
    prisma.forumTopic.findMany({
      where,
      select: TOPIC_SELECT,
      orderBy: [{ lastActivityAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.forumTopic.count({ where }),
  ]);

  return {
    items: items.map(toTopic),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createTopic({ title, body, allowedDepartments = [] }, actorId, prisma) {
  requireDb(prisma);
  const topic = await prisma.forumTopic.create({
    data: {
      title,
      allowedDepartments,
      createdById: actorId,
      messages: { create: { body, authorId: actorId } },
    },
    select: TOPIC_SELECT,
  });
  return toTopic(topic);
}

/** Returns one page of messages, oldest first. Without `before` it is the newest page. */
export async function listMessages(topicId, { before, limit }, actor, prisma) {
  requireDb(prisma);
  const topic = await requireVisibleTopic(topicId, actor, prisma);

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

export async function createMessage(topicId, body, actor, prisma) {
  requireDb(prisma);
  const actorId = typeof actor === 'string' ? actor : actor.id;
  await requireVisibleTopic(topicId, typeof actor === 'string' ? { id: actor, permissions: [] } : actor, prisma);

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

// The author can delete their topic while nobody else has replied; a moderator can delete any topic.
// Messages are soft-deleted, which hides the topic everywhere (see VISIBLE_TOPIC).
export async function deleteTopic(id, actor, prisma) {
  requireDb(prisma);
  const topic = await prisma.forumTopic.findUnique({ where: { id }, select: { id: true, createdById: true } });
  if (!topic) {
    throw new AppError('Forum topic not found.', 404, 'FORUM_TOPIC_NOT_FOUND');
  }
  const isModerator = actor.permissions.includes('users:manage');
  if (!isModerator) {
    if (topic.createdById !== actor.id) {
      throw new AppError('You can only delete your own topics.', 403, 'FORBIDDEN');
    }
    const otherReplies = await prisma.forumMessage.count({
      where: { topicId: id, deletedAt: null, authorId: { not: actor.id } },
    });
    if (otherReplies > 0) {
      throw new AppError('Others have replied to this topic, so only a moderator can delete it.', 409, 'TOPIC_HAS_REPLIES');
    }
  }
  await prisma.forumMessage.updateMany({
    where: { topicId: id, deletedAt: null },
    data: { deletedAt: new Date(), deletedById: actor.id },
  });
  return { deletedId: id };
}
