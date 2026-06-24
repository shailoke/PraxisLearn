import OpenAI from 'openai';
import type { NewsletterMessage } from './gmail';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const MAX_CHARS_PER_ISSUE = 8000;

export async function summarizeDigest(messages: NewsletterMessage[]): Promise<string> {
  if (messages.length === 0) {
    return 'No new issues from your tracked newsletters in the last day.';
  }

  const grouped = new Map<string, NewsletterMessage[]>();
  for (const msg of messages) {
    grouped.set(msg.source, [...(grouped.get(msg.source) ?? []), msg]);
  }

  const sections: string[] = [];
  for (const [source, msgs] of grouped) {
    const content = msgs
      .map((m) => `Subject: ${m.subject}\nDate: ${m.date}\n${m.text.slice(0, MAX_CHARS_PER_ISSUE)}`)
      .join('\n\n---\n\n');

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content:
            'You summarize newsletter issues into a tight, skimmable digest section for a busy reader who wants the business and AI context. Summarize the key points as 3-6 concise bullet points. No fluff, no preamble, just bullets.',
        },
        { role: 'user', content },
      ],
      max_tokens: 500,
      temperature: 0.3,
    });

    const summary = completion.choices[0]?.message?.content?.trim() ?? '(no summary available)';
    sections.push(`${source}\n${summary}`);
  }

  return sections.join('\n\n');
}
