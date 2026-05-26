import type { GhlClient } from "./client.js";

export interface SendEmailArgs {
  contactId: string;
  subject: string;
  html: string;
  fromName: string;
  fromEmail: string;
}

export interface SendSmsArgs {
  contactId: string;
  message: string;
}

interface MessageResponse {
  conversationId?: string;
  messageId?: string;
}

export async function sendEmail(client: GhlClient, args: SendEmailArgs): Promise<MessageResponse> {
  return client.post<MessageResponse>("/conversations/messages", {
    type: "Email",
    contactId: args.contactId,
    subject: args.subject,
    html: args.html,
    emailFrom: `${args.fromName} <${args.fromEmail}>`,
  });
}

export async function sendSms(client: GhlClient, args: SendSmsArgs): Promise<MessageResponse> {
  return client.post<MessageResponse>("/conversations/messages", {
    type: "SMS",
    contactId: args.contactId,
    message: args.message,
  });
}
