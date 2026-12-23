/** A message as the server sends it (REST history, POST response, socket "chat:message"). */
export interface ServerChatMessage {
  id: string;
  requestId: string;
  senderId: string | null;
  senderFirstName?: string | null;
  senderLastName?: string | null;
  body: string;
  /** ISO timestamp. */
  createdAt: string;
}

export type Delivery = 'sending' | 'sent' | 'failed';

/** A message in the UI. Messages the user just typed carry a local id until the server confirms. */
export interface ChatMessage extends ServerChatMessage {
  /** Set on messages sent from this device; stays the same after the server confirms. */
  clientId?: string;
  delivery: Delivery;
  /** Why a send failed (shown under the bubble). */
  error?: string;
  /** Arrived (or was typed) while the app was running, not loaded from history → animates in. */
  live?: boolean;
}

/** GET /request/{id}/chat/history */
export interface ChatHistoryPage {
  requestId: string;
  /** Oldest first. */
  messages: ServerChatMessage[];
  hasMore: boolean;
  /** Pass as `before` to fetch the page before this one. */
  nextBefore: string | null;
}

export interface ChatRoom {
  /** Oldest first. Confirmed messages, then the ones still on their way. */
  messages: ChatMessage[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  hasMore: boolean;
  nextBefore: string | null;
  loadingOlder: boolean;
  /** The request ended (completed / cancelled / expired) or we were removed: read-only. */
  closed: boolean;
  /** Messages from others that arrived while this chat wasn't open. */
  unread: number;
}

/** Ack the server sends back for chat socket events. */
export interface ChatAck<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
}
