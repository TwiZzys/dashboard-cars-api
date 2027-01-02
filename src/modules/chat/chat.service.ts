import { Prisma, type ReportReason } from '../../generated/prisma/client.js';
import { HttpError } from '../../lib/http-error.js';
import { prisma } from '../../lib/prisma.js';
import type { ListChatQuery } from './chat.schemas.js';

export async function getConversationForMember(id: number, userId: number) {
  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: { listing: true },
  });

  if (!conversation) {
    throw new HttpError(
      404,
      'Conversation not found',
      'CONVERSATION_NOT_FOUND',
    );
  }

  const isMember =
    conversation.buyerId === userId || conversation.listing.userId === userId;

  if (!isMember) {
    throw new HttpError(
      404,
      'Conversation not found',
      'CONVERSATION_NOT_FOUND',
    );
  }

  return conversation;
}

export async function getOrCreateConversation(
  listingId: number,
  buyerId: number,
) {
  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
  });

  if (listing?.status !== 'ACTIVE') {
    throw new HttpError(404, 'Listing not found', 'LISTING_NOT_FOUND');
  }

  if (listing.userId === buyerId) {
    throw new HttpError(
      400,
      'You cannot message yourself',
      'CANNOT_MESSAGE_SELF',
    );
  }

  const existing = await prisma.conversation.findUnique({
    where: { listingId_buyerId: { listingId, buyerId } },
  });

  if (existing) {
    return existing;
  }

  try {
    return await prisma.conversation.create({
      data: { listingId, buyerId },
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      return prisma.conversation.findUniqueOrThrow({
        where: { listingId_buyerId: { listingId, buyerId } },
      });
    }
    throw err;
  }
}

export async function listConversations(userId: number, query: ListChatQuery) {
  const where: Prisma.ConversationWhereInput = {
    OR: [{ buyerId: userId }, { listing: { userId } }],
  };

  const [items, total] = await prisma.$transaction([
    prisma.conversation.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      include: { listing: true },
    }),
    prisma.conversation.count({ where }),
  ]);

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function listMessages(
  id: number,
  userId: number,
  query: ListChatQuery,
) {
  await getConversationForMember(id, userId);

  const where: Prisma.MessageWhereInput = {
    conversationId: id,
  };

  const [items, total] = await prisma.$transaction([
    prisma.message.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.message.count({ where }),
  ]);

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function sendMessage(id: number, userId: number, text: string) {
  await getConversationForMember(id, userId);

  const [message] = await prisma.$transaction([
    prisma.message.create({
      data: { conversationId: id, senderId: userId, text },
    }),
    prisma.conversation.update({
      where: { id },
      data: { updatedAt: new Date() },
    }),
  ]);

  return message;
}

export async function markRead(id: number, userId: number) {
  await getConversationForMember(id, userId);

  await prisma.message.updateMany({
    where: {
      conversationId: id,
      senderId: { not: userId },
      readAt: null,
    },
    data: { readAt: new Date() },
  });
}

export async function reportMessage(
  messageId: number,
  userId: number,
  reason: ReportReason,
) {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
  });

  if (!message) {
    throw new HttpError(404, 'Message not found', 'MESSAGE_NOT_FOUND');
  }

  await getConversationForMember(message.conversationId, userId);

  if (message.senderId === userId) {
    throw new HttpError(
      400,
      'You cannot report your own message',
      'CANNOT_REPORT_OWN_MESSAGE',
    );
  }

  try {
    return await prisma.messageReport.create({
      data: { messageId, userId, reason },
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new HttpError(
        409,
        'You have already reported this message',
        'MESSAGE_ALREADY_REPORTED',
      );
    }
    throw err;
  }
}

export async function countUnreadMessages(userId: number) {
  const where: Prisma.MessageWhereInput = {
    readAt: null,
    senderId: { not: userId },
    conversation: {
      OR: [{ buyerId: userId }, { listing: { userId } }],
    },
  };
  return await prisma.message.count({ where });
}
