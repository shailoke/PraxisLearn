import { google } from 'googleapis';
import type { gmail_v1 } from 'googleapis';
import type { NewsletterSource } from './newsletters';

export interface NewsletterMessage {
  source: string;
  subject: string;
  date: string;
  text: string;
}

function getOAuthClient() {
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;
  const redirectUri = process.env.GMAIL_REDIRECT_URI || 'https://developers.google.com/oauthplayground';

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('Missing Gmail OAuth credentials (GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN)');
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return oauth2Client;
}

function findPart(parts: gmail_v1.Schema$MessagePart[], mimeType: string): string | null {
  for (const part of parts) {
    if (part.mimeType === mimeType && part.body?.data) return part.body.data;
    if (part.parts) {
      const nested = findPart(part.parts, mimeType);
      if (nested) return nested;
    }
  }
  return null;
}

function decodeBase64Url(data: string): string {
  return Buffer.from(data, 'base64url').toString('utf-8');
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractText(payload: gmail_v1.Schema$MessagePart | undefined): string {
  if (!payload) return '';
  if (payload.parts) {
    const plain = findPart(payload.parts, 'text/plain');
    if (plain) return decodeBase64Url(plain);
    const html = findPart(payload.parts, 'text/html');
    if (html) return stripHtml(decodeBase64Url(html));
    return '';
  }
  if (payload.body?.data) {
    const decoded = decodeBase64Url(payload.body.data);
    return payload.mimeType === 'text/html' ? stripHtml(decoded) : decoded;
  }
  return '';
}

export async function fetchNewsletterMessages(
  sources: NewsletterSource[],
  windowHours = 24,
): Promise<NewsletterMessage[]> {
  const auth = getOAuthClient();
  const gmail = google.gmail({ version: 'v1', auth });
  const days = Math.max(1, Math.ceil(windowHours / 24));

  const messages: NewsletterMessage[] = [];

  for (const source of sources) {
    const list = await gmail.users.messages.list({
      userId: 'me',
      q: `${source.query} newer_than:${days}d`,
      maxResults: 5,
    });

    for (const { id } of list.data.messages ?? []) {
      if (!id) continue;
      const msg = await gmail.users.messages.get({ userId: 'me', id, format: 'full' });
      const headers = msg.data.payload?.headers ?? [];
      const subject = headers.find((h) => h.name === 'Subject')?.value ?? '(no subject)';
      const date = headers.find((h) => h.name === 'Date')?.value ?? '';
      messages.push({ source: source.name, subject, date, text: extractText(msg.data.payload) });
    }
  }

  return messages;
}
