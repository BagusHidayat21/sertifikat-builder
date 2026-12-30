export const SUPPORT_CATEGORIES = [
  "getting-started",
  "templates",
  "issuance",
  "print",
  "billing",
  "team",
  "other",
] as const;

export type SupportTicketCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_PRIORITIES = ["low", "normal", "high", "urgent"] as const;

export type SupportTicketPriority = (typeof SUPPORT_PRIORITIES)[number];

export const SUPPORT_STATUSES = [
  "open",
  "in_progress",
  "waiting_customer",
  "resolved",
  "closed",
] as const;

export type SupportTicketStatus = (typeof SUPPORT_STATUSES)[number];

export interface SupportTicketRow {
  id: string;
  ticketNo: string;
  tenantId: string | null;
  tenantName: string | null;
  tenantSlug: string | null;
  createdBy: string;
  creatorName: string | null;
  creatorEmail: string | null;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  subject: string;
  description: string;
  lastReplyAt: string;
  createdAt: string;
}

export interface SupportTicketMessageRow {
  id: string;
  ticketId: string;
  senderId: string;
  senderName: string | null;
  senderKind: "customer" | "support";
  body: string;
  createdAt: string;
}
