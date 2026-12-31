import type { Server, Socket } from "socket.io";
import { z } from "zod";
import ApiError from "../comman/utils/api.error.js";
import * as chatService from "../module/chat-history/service.js";
import {
  removeUserFromRequestChat,
  setChatSocketServer,
} from "./chat-room.js";

type ChatAck = (result: {
  success: boolean;
  message?: string;
  data?: unknown;
}) => void;

const requestIdSchema = z.uuid();

const getRequestId = (payload: unknown) => {
  const requestId =
    payload && typeof payload === "object" && "requestId" in payload
      ? payload.requestId
      : undefined;
  const result = requestIdSchema.safeParse(requestId);
  if (!result.success) throw ApiError.badRequest("A valid requestId is required");
  return result.data;
};

const respondToChatEvent = (
  socket: Socket,
  ack: ChatAck | undefined,
  error?: unknown,
  data?: unknown,
) => {
  if (error) {
    const message =
      error instanceof ApiError
        ? error.message
        : "Unable to complete chat action";
    if (!(error instanceof ApiError)) {
      console.error("Chat socket event failed:", error);
    }
    if (ack) ack({ success: false, message });
    else socket.emit("chat:error", { message });
    return;
  }

  if (ack) ack({ success: true, data });
};

export const initChatSocket = (io: Server): void => {
  setChatSocketServer(io);

  io.on("connection", (socket) => {
    const user = socket.data.user;

    socket.on("chat:join", async (payload: unknown, ack?: ChatAck) => {
      try {
        const requestId = getRequestId(payload);
        console.log(
          `[Chat Socket] 📥 'chat:join' received from ${user?.firstName} (${user?.id}) for Room: ${requestId}`,
        );
        await chatService.joinChatRoom({ requestId }, user);
        await socket.join(requestId);
        socket.to(requestId).emit("chat:participant_joined", {
          requestId,
          userId: user.id,
        });
        socket.to(requestId).emit("chat:presence", {
          requestId,
          userId: user.id,
          online: true,
        });
        console.log(
          `[Chat Socket] ✅ User ${user?.firstName} (${user?.id}) joined Room: ${requestId}`,
        );
        respondToChatEvent(socket, ack, undefined, { requestId });
      } catch (error) {
        console.error(
          `[Chat Socket] ❌ 'chat:join' rejected for ${user?.firstName}:`,
          error instanceof Error ? error.message : error,
        );
        respondToChatEvent(socket, ack, error);
      }
    });

    socket.on("chat:leave", async (payload: unknown, ack?: ChatAck) => {
      try {
        const requestId = getRequestId(payload);
        console.log(
          `[Chat Socket] 🚪 'chat:leave' received from ${user?.firstName} (${user?.id}) for Room: ${requestId}`,
        );
        const result = await chatService.leaveChatRoom({ requestId }, user);
        if (result.permanent) {
          await removeUserFromRequestChat(user.id, requestId);
        } else {
          await socket.leave(requestId);
        }
        console.log(
          `[Chat Socket] ✅ User ${user?.firstName} (${user?.id}) left Room: ${requestId} (Permanent: ${result.permanent})`,
        );
        respondToChatEvent(socket, ack, undefined, result);
      } catch (error) {
        console.error(
          `[Chat Socket] ❌ 'chat:leave' failed for ${user?.firstName}:`,
          error instanceof Error ? error.message : error,
        );
        respondToChatEvent(socket, ack, error);
      }
    });

    socket.on("chat:message", async (payload: unknown, ack?: ChatAck) => {
      try {
        const requestId = getRequestId(payload);
        const body =
          payload && typeof payload === "object" && "body" in payload
            ? payload.body
            : undefined;
        const replyToMessageId =
          payload && typeof payload === "object" && "replyToMessageId" in payload
            ? payload.replyToMessageId
            : undefined;
        console.log(
          `[Chat Socket] 📩 'chat:message' incoming from ${user?.firstName} (${user?.id}) for Room: ${requestId}`,
        );
        const message = await chatService.sendChatMessage(
          { requestId },
          user,
          body,
          replyToMessageId,
        );
        respondToChatEvent(socket, ack, undefined, message);
      } catch (error) {
        console.error(
          `[Chat Socket] ❌ 'chat:message' rejected for ${user?.firstName}:`,
          error instanceof Error ? error.message : error,
        );
        respondToChatEvent(socket, ack, error);
      }
    });

    // "Is typing…" — relayed to the rest of the room only, never stored. Fire-and-forget:
    // the sender re-sends `typing: true` every few seconds while typing, and clients
    // drop a typist they haven't heard from, so a lost `false` can't stick.
    socket.on("chat:typing", (payload: unknown) => {
      let requestId: string;
      try {
        requestId = getRequestId(payload);
      } catch {
        return;
      }
      // Only someone already in this request's chat room may type in it.
      if (!socket.rooms.has(requestId)) return;
      const typing =
        !!payload &&
        typeof payload === "object" &&
        "typing" in payload &&
        payload.typing === true;
      socket.to(requestId).emit("chat:typing", {
        requestId,
        userId: user.id,
        firstName: user.firstName ?? null,
        typing,
      });
    });

    // "I've arrived" — live only, never stored (no schema change). Relayed inside the
    // request's room, which holds exactly the requester and the assigned volunteers.
    socket.on("request:arrived", (payload: unknown) => {
      let requestId: string;
      try {
        requestId = getRequestId(payload);
      } catch {
        return;
      }
      if (!socket.rooms.has(requestId)) return;
      socket.to(requestId).emit("request:arrived", {
        requestId,
        volunteerId: user.id,
      });
    });

    // The requester's app (re)opened and lost the live state: volunteers who have
    // arrived answer by sending "request:arrived" again.
    socket.on("request:arrival_check", (payload: unknown) => {
      let requestId: string;
      try {
        requestId = getRequestId(payload);
      } catch {
        return;
      }
      if (!socket.rooms.has(requestId)) return;
      socket.to(requestId).emit("request:arrival_check", { requestId });
    });

    // "Online" in a chat = this user has the app connected. Everyone in a request's chat
    // is auto-joined to its room on connect (below), so the room's sockets are who's online.
    socket.on("chat:presence", async (payload: unknown, ack?: ChatAck) => {
      try {
        const requestId = getRequestId(payload);
        if (!socket.rooms.has(requestId)) {
          throw ApiError.forbidden("You are not part of this chat");
        }
        const sockets = await io.in(requestId).fetchSockets();
        const online = [
          ...new Set(
            sockets
              .map((s) => (s.data.user as { id?: string } | undefined)?.id)
              .filter((id): id is string => !!id && id !== user.id),
          ),
        ];
        respondToChatEvent(socket, ack, undefined, { requestId, online });
      } catch (error) {
        respondToChatEvent(socket, ack, error);
      }
    });

    // Rooms are already emptied by "disconnect", so note the chat rooms while leaving.
    let leavingRooms: string[] = [];
    socket.on("disconnecting", () => {
      leavingRooms = [...socket.rooms].filter(
        (r) => r !== socket.id && r !== user.id && r !== `user:${user.id}`,
      );
    });
    socket.on("disconnect", () => {
      void (async () => {
        // Still online on another device/tab: say nothing.
        const others = await io.in(`user:${user.id}`).fetchSockets();
        if (others.length > 0) return;
        for (const requestId of leavingRooms) {
          io.to(requestId).emit("chat:presence", {
            requestId,
            userId: user.id,
            online: false,
          });
        }
      })().catch((error: unknown) => {
        console.error("Unable to broadcast offline presence:", error);
      });
    });

    void (async () => {
      await socket.join(`user:${user.id}`);
      const requestIds = await chatService.chatRoomsForUser(user.id);
      if (requestIds.length > 0) {
        console.log(
          `[Chat Socket] 🔄 Auto-joining ${user?.firstName} to (${requestIds.length}) active chat room(s):`,
          requestIds,
        );
      }
      await socket.join(requestIds);
      for (const requestId of requestIds) {
        socket.to(requestId).emit("chat:presence", {
          requestId,
          userId: user.id,
          online: true,
        });
      }
    })().catch((error: unknown) => {
      console.error("Unable to join user's active chat rooms:", error);
      socket.emit("chat:error", { message: "Unable to load active chat rooms" });
    });
  });
};
