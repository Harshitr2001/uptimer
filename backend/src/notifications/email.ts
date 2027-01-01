import axios from 'axios';
import nodemailer from 'nodemailer';
import { config } from '../config.js';

interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const TIMEOUT_MS = 15_000;
const from = `Uptimer <${config.SENDER_EMAIL}>`;

/** Some hosts block mail ports, so Resend's web API is an alternative to SMTP. */
async function sendWithResend(email: Email): Promise<void> {
  await axios.post(
    config.RESEND_API_URL,
    { ...email, from },
    { headers: { Authorization: `Bearer ${config.RESEND_API_KEY}` }, timeout: TIMEOUT_MS }
  );
}

async function sendWithSmtp(email: Email): Promise<void> {
  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    connectionTimeout: TIMEOUT_MS,
    ...(config.SENDER_EMAIL_PASSWORD
      ? { auth: { user: config.SENDER_EMAIL, pass: config.SENDER_EMAIL_PASSWORD } }
      : {})
  });
  await transport.sendMail({ ...email, from });
}

export const emailIsSetUp = Boolean(config.SENDER_EMAIL && (config.RESEND_API_KEY || config.SMTP_HOST));

export async function sendEmail(email: Email): Promise<void> {
  if (!emailIsSetUp) {
    throw new Error('Email is not set up on this server');
  }
  await (config.RESEND_API_KEY ? sendWithResend(email) : sendWithSmtp(email));
}
