import nodemailer from 'nodemailer';

export async function sendDigestEmail(subject: string, body: string) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM ?? user;
  const to = process.env.DIGEST_RECIPIENT_EMAIL;

  if (!host || !user || !pass || !to) {
    throw new Error(
      'Missing SMTP configuration (SMTP_HOST, SMTP_USER, SMTP_PASS, DIGEST_RECIPIENT_EMAIL)',
    );
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({ from, to, subject, text: body });
}
