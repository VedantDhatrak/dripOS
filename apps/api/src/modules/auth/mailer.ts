import nodemailer, { type Transporter } from 'nodemailer';
import type { OtpPurpose } from '@dripos/shared';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { buildOtpEmailContent } from './emailTemplates';

export interface SendOtpEmailInput {
  to: string;
  recipientName?: string;
  otp: string;
  purpose: OtpPurpose;
  copyUrl?: string;
}

export interface EmailSender {
  readonly name: string;
  sendOtpEmail(input: SendOtpEmailInput): Promise<void>;
}

export class SmtpEmailSender implements EmailSender {
  readonly name = 'smtp';
  private readonly transporter: Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }

  async sendOtpEmail(input: SendOtpEmailInput): Promise<void> {
    const { subject, html, text } = buildOtpEmailContent({
      recipientName: input.recipientName,
      otp: input.otp,
      purpose: input.purpose,
      copyUrl: input.copyUrl,
    });

    const fromAddress = env.FROM_EMAIL || env.SMTP_USER;
    await this.transporter.sendMail({
      from: `"${env.FROM_NAME}" <${fromAddress}>`,
      to: input.to,
      subject,
      text,
      html,
    });

    logger.info(
      { to: input.to, purpose: input.purpose },
      'Sent OTP email via SMTP'
    );
  }
}

export interface CapturedOtpEmail extends SendOtpEmailInput {
  subject: string;
  html: string;
}

export class MockEmailSender implements EmailSender {
  readonly name = 'mock-email';
  public sentEmails: CapturedOtpEmail[] = [];

  async sendOtpEmail(input: SendOtpEmailInput): Promise<void> {
    const { subject, html } = buildOtpEmailContent({
      recipientName: input.recipientName,
      otp: input.otp,
      purpose: input.purpose,
      copyUrl: input.copyUrl,
    });
    this.sentEmails.push({ ...input, subject, html });
  }
}

export function getEmailSender(): EmailSender {
  if (env.NODE_ENV === 'test') {
    return new MockEmailSender();
  }
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    logger.warn(
      'SMTP credentials missing in .env; falling back to MockEmailSender (OTPs will not be emailed)'
    );
    return new MockEmailSender();
  }
  logger.info(
    { host: env.SMTP_HOST, port: env.SMTP_PORT, user: env.SMTP_USER },
    'Initialized SmtpEmailSender'
  );
  return new SmtpEmailSender();
}

