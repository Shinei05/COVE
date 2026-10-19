import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../config';
import { logger } from '../logger';

export interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface SendMailResult {
  sent: boolean;
  messageId?: string;
}

// Cached transporter instance
let transporter: Transporter | null = null;

export function getTransporter(): Transporter | null {
  if (transporter) return transporter;

  if (config.SMTP_HOST && config.SMTP_USER) {
    transporter = nodemailer.createTransport({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.SMTP_SECURE,
      auth: {
        user: config.SMTP_USER,
        pass: config.SMTP_PASS ?? '',
      },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    });
    logger.info({ host: config.SMTP_HOST, port: config.SMTP_PORT }, '[MAILER] Initialized SMTP transporter');
    return transporter;
  }

  return null;
}

export function resetTransporterForTesting(customTransporter: Transporter | null = null): void {
  transporter = customTransporter;
}

export async function sendMail(options: SendMailOptions): Promise<SendMailResult> {
  const from = `"${config.FROM_NAME}" <${config.FROM_EMAIL}>`;
  const transport = getTransporter();

  if (!transport) {
    // Development / Local Fallback
    logger.info(
      {
        to: options.to,
        subject: options.subject,
        devFallback: true,
      },
      `[MAILER DEV] To: ${options.to} | Subject: ${options.subject}\n${options.text}`
    );
    return { sent: true, messageId: `dev-${Date.now()}` };
  }

  try {
    const info = await transport.sendMail({
      from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });
    logger.info({ messageId: info.messageId, to: options.to }, '[MAILER] Email sent successfully');
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    logger.error({ err, to: options.to, subject: options.subject }, '[MAILER] Failed to send email');
    throw err;
  }
}

function baseHtmlTemplate(title: string, bodyContent: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color: #f8fafc; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width: 520px; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
          <!-- Header -->
          <tr>
            <td style="background-color: #0f172a; padding: 24px 32px; text-align: left;">
              <span style="font-size: 20px; font-weight: 700; color: #ffffff; letter-spacing: -0.5px;">Cove</span>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding: 32px;">
              ${bodyContent}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; background-color: #f1f5f9; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0;">
              This is an automated message from Cove. Please do not reply directly to this email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendVerificationEmail(to: string, name: string, code: string): Promise<boolean> {
  const subject = `Your Cove verification code is ${code}`;
  const greeting = name ? `Hi ${name},` : 'Hello,';

  const text = `${greeting}\n\nYour 6-digit email verification code for Cove is:\n\n${code}\n\nThis code will expire in 15 minutes. If you did not request this, please disregard this email.`;

  const bodyContent = `
    <h1 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #0f172a;">Verify your email address</h1>
    <p style="margin: 0 0 24px; font-size: 15px; line-height: 1.5; color: #334155;">
      ${greeting} Use the verification code below to confirm your email address for your Cove account:
    </p>
    <div style="background-color: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 8px; padding: 18px; text-align: center; margin: 0 0 24px;">
      <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #2563eb;">${code}</span>
    </div>
    <p style="margin: 0 0 8px; font-size: 13px; color: #64748b;">
      ⏱️ This code will expire in <strong>15 minutes</strong>.
    </p>
    <p style="margin: 0; font-size: 13px; color: #64748b;">
      If you did not request this code, you can safely ignore this email.
    </p>
  `;

  const html = baseHtmlTemplate('Verify your email address - Cove', bodyContent);
  const result = await sendMail({ to, subject, text, html });
  return result.sent;
}

export async function sendPasswordSecurityEmail(to: string, name: string, code: string): Promise<boolean> {
  const subject = `Your Cove password verification code is ${code}`;
  const greeting = name ? `Hi ${name},` : 'Hello,';

  const text = `${greeting}\n\nYour 6-digit password verification code for Cove is:\n\n${code}\n\nThis code expires in 15 minutes. Never share this code with anyone.\n\nIf you did not request a password change, please review your account security immediately.`;

  const bodyContent = `
    <h1 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #0f172a;">Password change verification</h1>
    <p style="margin: 0 0 24px; font-size: 15px; line-height: 1.5; color: #334155;">
      ${greeting} We received a request for your Cove account. Use the code below to proceed:
    </p>
    <div style="background-color: #fef2f2; border: 1px dashed #fca5a5; border-radius: 8px; padding: 18px; text-align: center; margin: 0 0 24px;">
      <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #dc2626;">${code}</span>
    </div>
    <p style="margin: 0 0 8px; font-size: 13px; color: #64748b;">
      ⏱️ This code will expire in <strong>15 minutes</strong>.
    </p>
    <p style="margin: 0; font-size: 13px; color: #b91c1c;">
      ⚠️ Never share this code with anyone. Cove support will never ask for your code.
    </p>
  `;

  const html = baseHtmlTemplate('Password Verification - Cove', bodyContent);
  const result = await sendMail({ to, subject, text, html });
  return result.sent;
}

export async function sendPasswordChangeAlertEmail(to: string, name: string): Promise<boolean> {
  const subject = 'Your Cove account password was changed';
  const greeting = name ? `Hi ${name},` : 'Hello,';

  const text = `${greeting}\n\nThis email confirms that the password for your Cove account was successfully changed.\n\nIf you made this change, no further action is needed.\n\nIf you did NOT make this change, please secure your account or reset your password immediately.`;

  const bodyContent = `
    <h1 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #0f172a;">Password Changed</h1>
    <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.5; color: #334155;">
      ${greeting} The password for your Cove account was just updated.
    </p>
    <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #334155;">
      All other active sessions have been signed out for your security.
    </p>
    <div style="background-color: #f1f5f9; border-radius: 8px; padding: 14px; margin: 0 0 20px; font-size: 13px; color: #475569;">
      If you did not perform this action, please secure your account immediately.
    </div>
  `;

  const html = baseHtmlTemplate('Password Changed - Cove', bodyContent);
  const result = await sendMail({ to, subject, text, html });
  return result.sent;
}
