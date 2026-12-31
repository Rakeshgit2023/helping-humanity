/** The message a reply points to, as the server sends it. */
export interface ChatReplyPreview {
  id: string;
  senderId: string | null;
  senderFirstName: string | null;
  senderLastName: string | null;
  body: string;
  createdAt: string;
}

/** One message, as GET history / the "chat:message" socket event send it. */
export interface ChatMessage {
  id: string;
  requestId: string;
  senderId: string | null;
  senderFirstName: string | null;
  senderLastName: string | null;
  body: string;
  replyToMessageId: string | null;
  replyTo: ChatReplyPreview | null;
  createdAt: string;
}

/**
 * A message on screen. Ours start as "sending" with a local id until the server
 * answers with the real one.
 */
export interface ChatItem extends ChatMessage {
  status: 'sent' | 'sending' | 'failed';
  /** Local id of a message we sent, kept so retry can find it. */
  localId?: string;
}

export interface ChatHistoryPage {
  requestId: string;
  messages: ChatMessage[];
  /** The request is over (completed / cancelled / expired): read-only. */
  closed?: boolean;
  hasMore: boolean;
  nextBefore: string | null;
}

/** Shape of every chat socket ack. */
export interface ChatAck<T> {
  success: boolean;
  message?: string;
  data?: T;
}
