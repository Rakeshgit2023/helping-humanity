import {
  and,
  eq,
  isNotNull,
  isNull,
  lt,
  notInArray,
  or,
} from "drizzle-orm/sql/expressions/conditions";
import { desc } from "drizzle-orm/sql/expressions/select";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "../../../db/index.js";
import {
  requestAssignments,
  chatMessages,
  requests,
  users,
} from "../../../db/schema.js";
import { withErrorHandling } from "../../comman/middleware/withErrorHandling.js";
import ApiError from "../../comman/utils/api.error.js";
import type { User } from "../../comman/utils/jwt.js";
import type { ChatHistoryQueryInput } from "./dto/chatHistory.dto.js";
import type { RequestIdParamInput } from "../request/dto/requestIdParam.dto.js";
import {
  publishChatMessage,
  type ChatReplyPreview,
} from "../../socket/chat-room.js";

const replyToMessageIdSchema = z.uuid();

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type DbOrTx = typeof db | Tx;

const ensureActiveChatParticipant = async (
  executor: DbOrTx,
  requestId: string,
  requesterId: string,
  userId: string,
) => {
  if (requesterId === userId) return;

  const [assignment] = await executor
    .select({ volunteerId: requestAssignments.volunteerId })
    .from(requestAssignments)
    .where(
      and(
        eq(requestAssignments.requestId, requestId),
        eq(requestAssignments.volunteerId, userId),
        isNull(requestAssignments.cancelledAt),
      ),
    )
    .limit(1);

  if (!assignment) {
    throw ApiError.forbidden(
      "Only the requester and accepted volunteers can participate in this chat",
    );
  }
};

export const chatRoomsForUser = withErrorHandling(
  "Get active chat rooms for user",
  async (userId: string) => {
    const rooms = await db
      .select({ requestId: requests.id })
      .from(requests)
      .leftJoin(
        requestAssignments,
        and(
          eq(requestAssignments.requestId, requests.id),
          eq(requestAssignments.volunteerId, userId),
          isNull(requestAssignments.cancelledAt),
        ),
      )
      .where(
        and(
          notInArray(requests.status, ["completed", "cancelled", "expired"]),
          or(
            eq(requests.requesterId, userId),
            isNotNull(requestAssignments.volunteerId),
          ),
        ),
      );

    return rooms.map((room) => room.requestId);
  },
);

export const joinChatRoom = withErrorHandling(
  "Join request chat",
  async ({ requestId }: RequestIdParamInput, user: User) => {
    await db.transaction(async (tx) => {
      const [request] = await tx
        .select({ requesterId: requests.requesterId, status: requests.status })
        .from(requests)
        .where(eq(requests.id, requestId))
        .limit(1);

      if (!request) throw ApiError.notFound("Request not found");
      if (["completed", "cancelled", "expired"].includes(request.status)) {
        throw ApiError.badRequest("This request chat is closed");
      }

      await ensureActiveChatParticipant(
        tx,
        requestId,
        request.requesterId,
        user.id,
      );
    });

    return { requestId };
  },
);

export const leaveChatRoom = withErrorHandling(
  "Leave request chat",
  async ({ requestId }: RequestIdParamInput, user: User) => {
    const [request] = await db
      .select({ requesterId: requests.requesterId })
      .from(requests)
      .where(eq(requests.id, requestId))
      .limit(1);

    if (!request) throw ApiError.notFound("Request not found");

    await ensureActiveChatParticipant(
      db,
      requestId,
      request.requesterId,
      user.id,
    );

    return { requestId, permanent: false };
  },
);

export const sendChatMessage = withErrorHandling(
  "Send request chat message",
  async (
    { requestId }: RequestIdParamInput,
    user: User,
    body: unknown,
    rawReplyToMessageId?: unknown,
  ) => {
    if (typeof body !== "string" || !body.trim() || body.trim().length > 4000) {
      throw ApiError.badRequest("Message must contain 1 to 4000 characters");
    }

    let replyToMessageId: string | null = null;
    if (rawReplyToMessageId !== undefined && rawReplyToMessageId !== null) {
      const parsedReplyId = replyToMessageIdSchema.safeParse(rawReplyToMessageId);
      if (!parsedReplyId.success) {
        throw ApiError.badRequest("A valid replyToMessageId is required");
      }
      replyToMessageId = parsedReplyId.data;
    }

    const { message, replyTo } = await db.transaction(async (tx) => {
      const [request] = await tx
        .select({ requesterId: requests.requesterId, status: requests.status })
        .from(requests)
        .where(eq(requests.id, requestId))
        .limit(1);

      if (!request) throw ApiError.notFound("Request not found");
      if (["completed", "cancelled", "expired"].includes(request.status)) {
        throw ApiError.badRequest("This request chat is closed");
      }

      await ensureActiveChatParticipant(
        tx,
        requestId,
        request.requesterId,
        user.id,
      );

      let replyTo: ChatReplyPreview | null = null;
      if (replyToMessageId) {
        const [targetMessage] = await tx
          .select({
            id: chatMessages.id,
            senderId: chatMessages.senderId,
            senderFirstName: users.firstName,
            senderLastName: users.lastName,
            body: chatMessages.body,
            createdAt: chatMessages.createdAt,
          })
          .from(chatMessages)
          .leftJoin(users, eq(users.id, chatMessages.senderId))
          .where(
            and(
              eq(chatMessages.id, replyToMessageId),
              eq(chatMessages.requestId, requestId),
            ),
          )
          .limit(1);

        if (!targetMessage) {
          throw ApiError.notFound("Replied message not found in this chat");
        }
        replyTo = targetMessage;
      }

      const [message] = await tx
        .insert(chatMessages)
        .values({
          requestId,
          senderId: user.id,
          body: body.trim(),
          replyToMessageId,
        })
        .returning({
          id: chatMessages.id,
          requestId: chatMessages.requestId,
          senderId: chatMessages.senderId,
          body: chatMessages.body,
          replyToMessageId: chatMessages.replyToMessageId,
          createdAt: chatMessages.createdAt,
        });

      if (!message) throw ApiError.internal("Failed to save chat message");
      return { message, replyTo };
    });

    const fullMessage = {
      ...message,
      senderFirstName: user.firstName,
      senderLastName: user.lastName,
      replyTo,
    };
    publishChatMessage(fullMessage);
    return fullMessage;
  },
);

export const getChatHistory = withErrorHandling(
  "Get request chat history",
  async (
    { requestId }: RequestIdParamInput,
    { limit, before }: ChatHistoryQueryInput,
    user: User,
  ) => {
    const [request] = await db
      .select({ requesterId: requests.requesterId, status: requests.status })
      .from(requests)
      .where(eq(requests.id, requestId))
      .limit(1);

    if (!request) throw ApiError.notFound("Request not found");

    if (request.requesterId !== user.id) {
      const [assignment] = await db
        .select({ volunteerId: requestAssignments.volunteerId })
        .from(requestAssignments)
        .where(
          and(
            eq(requestAssignments.requestId, requestId),
            eq(requestAssignments.volunteerId, user.id),
            isNull(requestAssignments.cancelledAt),
          ),
        )
        .limit(1);

      if (!assignment) {
        throw ApiError.forbidden(
          "You are not a participant in this request chat",
        );
      }
    }

    const conditions = [eq(chatMessages.requestId, requestId)];
    if (before) conditions.push(lt(chatMessages.createdAt, new Date(before)));

    const replyMessages = alias(chatMessages, "reply_messages");
    const replyUsers = alias(users, "reply_users");

    const rows = await db
      .select({
        id: chatMessages.id,
        requestId: chatMessages.requestId,
        senderId: chatMessages.senderId,
        senderFirstName: users.firstName,
        senderLastName: users.lastName,
        body: chatMessages.body,
        replyToMessageId: chatMessages.replyToMessageId,
        replyToId: replyMessages.id,
        replyToSenderId: replyMessages.senderId,
        replyToSenderFirstName: replyUsers.firstName,
        replyToSenderLastName: replyUsers.lastName,
        replyToBody: replyMessages.body,
        replyToCreatedAt: replyMessages.createdAt,
        createdAt: chatMessages.createdAt,
      })
      .from(chatMessages)
      .leftJoin(users, eq(users.id, chatMessages.senderId))
      .leftJoin(
        replyMessages,
        eq(replyMessages.id, chatMessages.replyToMessageId),
      )
      .leftJoin(replyUsers, eq(replyUsers.id, replyMessages.senderId))
      .where(and(...conditions))
      .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const messages = rows
      .slice(0, limit)
      .reverse()
      .map(
        ({
          replyToId,
          replyToSenderId,
          replyToSenderFirstName,
          replyToSenderLastName,
          replyToBody,
          replyToCreatedAt,
          ...message
        }) => ({
          ...message,
          replyTo:
            replyToId && replyToBody !== null && replyToCreatedAt !== null
              ? {
                  id: replyToId,
                  senderId: replyToSenderId,
                  senderFirstName: replyToSenderFirstName,
                  senderLastName: replyToSenderLastName,
                  body: replyToBody,
                  createdAt: replyToCreatedAt,
                }
              : null,
        }),
      );

    return {
      requestId,
      messages,
      // Read-only once the request is over: lets a chat opened later show as closed at once.
      closed: ["completed", "cancelled", "expired"].includes(request.status),
      hasMore,
      nextBefore: hasMore ? messages[0]?.createdAt.toISOString() ?? null : null,
    };
  },
);
