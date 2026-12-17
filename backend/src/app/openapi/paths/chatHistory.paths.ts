import z from "zod";
import { commonErrorResponses } from "../../comman/dto/response.dto.js";
import { requestIdParamSchema } from "../../module/request/dto/requestIdParam.dto.js";
import { chatHistoryQuerySchema } from "../../module/chat-history/dto/chatHistory.dto.js";
import { sendChatMessageSchema } from "../../module/chat-history/dto/sendChatMessage.dto.js";
import { registry } from "../registry.js";

const requestIdParamsSchema = requestIdParamSchema.extend({
  requestId: requestIdParamSchema.shape.requestId.openapi({
    param: {
      name: "requestId",
      in: "path",
    },
    description: "UUID of the request",
    example: "550e8400-e29b-41d4-a716-446655440000",
  }),
});

const chatActionResponseSchema = (data: z.ZodType) =>
  z.object({
    message: z.string(),
    data,
  });

const chatHistoryResponseSchema = chatActionResponseSchema(
  z.object({
    requestId: z.uuid(),
    messages: z.array(
      z.object({
        id: z.uuid(),
        requestId: z.uuid(),
        senderId: z.uuid().nullable(),
        senderFirstName: z.string().nullable(),
        senderLastName: z.string().nullable(),
        body: z.string(),
        createdAt: z.iso.datetime(),
      }),
    ),
    hasMore: z.boolean(),
    nextBefore: z.iso.datetime().nullable(),
  }),
);

const sendChatMessageResponseSchema = chatActionResponseSchema(
  z.object({
    id: z.uuid(),
    requestId: z.uuid(),
    senderId: z.uuid(),
    body: z.string(),
    createdAt: z.iso.datetime(),
  }),
);

registry.registerPath({
  method: "get",
  path: "/request/{requestId}/chat/history",
  tags: ["Request"],
  summary: "Fetch request chat history",
  description:
    "Returns chat messages in chronological order for the requester and accepted volunteers. " +
    "Use `nextBefore` as the `before` query parameter to fetch older messages. " +
    "Live chat uses Socket.IO authenticated with the existing `auth.token`; the room id is the request UUID. " +
    "Events: `chat:join` and `chat:leave` accept `{ requestId }`; `chat:message` accepts " +
    "`{ requestId, body }` (1-4000 characters). The requester is enrolled on request creation and " +
    "each volunteer is enrolled and joined on acceptance. A volunteer's `chat:leave` is permanent; " +
    "completed, cancelled, and expired requests close the room.",
  security: [{ bearerAuth: [] }],
  request: {
    params: requestIdParamsSchema,
    query: chatHistoryQuerySchema,
  },
  responses: {
    200: {
      description: "Chat history fetched successfully",
      content: {
        "application/json": {
          schema: chatHistoryResponseSchema,
        },
      },
    },
    ...commonErrorResponses,
  },
});

registry.registerPath({
  method: "post",
  path: "/request/{requestId}/chat/messages",
  tags: ["Request"],
  summary: "Send a request chat message",
  description:
    "Saves and broadcasts a message to the request chat. Only the requester and accepted volunteers " +
    "who have not left the chat may send messages. Messages are limited to 4000 characters.",
  security: [{ bearerAuth: [] }],
  request: {
    params: requestIdParamsSchema,
    body: {
      content: {
        "application/json": {
          schema: sendChatMessageSchema,
          example: { body: "I am on my way." },
        },
      },
    },
  },
  responses: {
    201: {
      description: "Chat message sent successfully",
      content: {
        "application/json": {
          schema: sendChatMessageResponseSchema,
        },
      },
    },
    ...commonErrorResponses,
  },
});
