const nodemailer = require('nodemailer');
const { primaryClientUrl } = require('./allowedOrigins');

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = parseInt(process.env.SMTP_PORT, 10) || 587;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const EMAIL_FROM = process.env.EMAIL_FROM || 'Job Portal <no-reply@jobportal.dev>';

const isSmtpConfigured = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS);

let transporter = null;
if (isSmtpConfigured) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

/**
 * Sends an email if SMTP credentials are configured. Otherwise, logs the
 * message to the console so local development / demo environments can
 * still complete verification and password-reset flows end-to-end.
 */
async function sendEmail({ to, subject, html, text, attachments }) {
  if (!isSmtpConfigured) {
    if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
      // Never log verification/reset links (bearer tokens) in production logs.
      console.error('[emailService] SMTP not configured — email not sent.');
      return { delivered: false, mode: 'disabled' };
    }
    console.log('[emailService] SMTP not configured — logging email instead of sending it.');
    console.log(`To: ${to}\nSubject: ${subject}\nBody:\n${text || html}`);
    return { delivered: false, mode: 'console' };
  }

  await transporter.sendMail({
    from: EMAIL_FROM,
    to,
    subject,
    html,
    text,
    attachments,
  });
  return { delivered: true, mode: 'smtp' };
}

async function sendVerificationEmail(to, rawToken) {
  const verifyUrl = `${primaryClientUrl()}/verify-email/${rawToken}`;
  return sendEmail({
    to,
    subject: 'Verify your Rozvia account',
    text: `Welcome to Rozvia! Verify your email by visiting: ${verifyUrl} (this link expires in 24 hours).`,
    html: `<p>Welcome to Rozvia!</p><p>Please verify your email by clicking the link below (expires in 24 hours):</p><p><a href="${verifyUrl}">${verifyUrl}</a></p>`,
  });
}

async function sendPasswordResetEmail(to, rawToken) {
  const resetUrl = `${primaryClientUrl()}/reset-password/${rawToken}`;
  return sendEmail({
    to,
    subject: 'Reset your Rozvia password',
    text: `We received a request to reset your password. Visit: ${resetUrl} (this link expires in 1 hour). If you didn't request this, you can safely ignore this email.`,
    html: `<p>We received a request to reset your password.</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>This link expires in 1 hour. If you didn't request this, you can safely ignore this email.</p>`,
  });
}

module.exports = { sendEmail, sendVerificationEmail, sendPasswordResetEmail, isSmtpConfigured };
