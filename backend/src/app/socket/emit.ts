import { getIO } from "./socket.js";

/** One realtime event for one or more users (each user is a room named after their id). */
export type SocketEvent = { to: string[]; event: string; data: unknown };

/**
 * Send events to users' rooms. Call this only AFTER the DB transaction has
 * committed, so the app never hears about something that was rolled back.
 * Empty `to` lists are skipped; a user listed twice gets the event once.
 */
export const emitEvents = (events: SocketEvent[]) => {
  const io = getIO();
  if (!io) return;
  for (const e of events) {
    for (const userId of new Set(e.to)) {
      io.to(userId).emit(e.event, e.data);
    }
  }
};
