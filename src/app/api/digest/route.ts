import { NextResponse } from 'next/server';
import { fetchNewsletterMessages } from '@/lib/gmail';
import { NEWSLETTER_SOURCES } from '@/lib/newsletters';
import { summarizeDigest } from '@/lib/digestSummarizer';
import { sendDigestEmail } from '@/lib/digestMailer';

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers.get('authorization');
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  try {
    const messages = await fetchNewsletterMessages(NEWSLETTER_SOURCES);
    const digest = await summarizeDigest(messages);
    const today = new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    await sendDigestEmail(`Daily Newsletter Digest – ${today}`, digest);

    return NextResponse.json({ ok: true, issuesFound: messages.length });
  } catch (error) {
    console.error('Digest job failed:', error);
    return NextResponse.json({ error: 'Failed to run digest job' }, { status: 500 });
  }
}
