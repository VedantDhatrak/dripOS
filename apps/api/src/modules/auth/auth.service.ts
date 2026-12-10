import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type {
  AuthSessionResponse,
  AuthUser,
  ForgotPasswordInput,
  LoginInput,
  OtpPurpose,
  ResendOtpInput,
  ResetPasswordInput,
  SignUpInput,
  SignUpPendingResponse,
  VerifyOtpInput,
} from '@dripos/shared';
import { env } from '../../config/env';
import { AppError } from '../../middleware/errorHandler';
import { OtpCodeModel } from '../../models/otpCode.model';
import { UserModel, type UserDocument } from '../../models/user.model';
import { type EmailSender } from './mailer';

const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

function toAuthUser(doc: UserDocument): AuthUser {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    isVerified: doc.isVerified,
  };
}

function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function signUserJwt(user: UserDocument): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      name: user.name,
    },
    env.JWT_SECRET,
    options
  );
}

export class AuthService {
  constructor(private readonly emailSender: EmailSender) {}

  private buildCopyUrl(otp: string, requestBaseUrl?: string): string | undefined {
    const base = env.PUBLIC_API_URL || requestBaseUrl;
    if (!base) return undefined;
    return `${base.replace(/\/+$/, '')}/api/v1/auth/otp-copy?code=${encodeURIComponent(otp)}`;
  }

  private async issueAndSendOtp(
    email: string,
    purpose: OtpPurpose,
    recipientName?: string,
    requestBaseUrl?: string
  ): Promise<void> {
    const otp = generateSixDigitOtp();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await OtpCodeModel.deleteMany({ email, purpose });
    await OtpCodeModel.create({
      email,
      purpose,
      code: otp,
      attempts: 0,
      expiresAt,
    });

    await this.emailSender.sendOtpEmail({
      to: email,
      recipientName,
      otp,
      purpose,
      copyUrl: this.buildCopyUrl(otp, requestBaseUrl),
    });
  }

  private async verifyOtpRecord(
    email: string,
    purpose: OtpPurpose,
    otp: string
  ): Promise<void> {
    const record = await OtpCodeModel.findOne({ email, purpose }).sort({
      createdAt: -1,
    });

    if (!record || record.expiresAt.getTime() < Date.now()) {
      throw new AppError(
        400,
        'OTP_EXPIRED',
        'Verification code has expired or does not exist. Request a new code.'
      );
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      throw new AppError(
        429,
        'OTP_MAX_ATTEMPTS',
        'Too many incorrect attempts. Please request a new verification code.'
      );
    }

    if (record.code !== otp) {
      record.attempts += 1;
      await record.save();
      throw new AppError(400, 'INVALID_OTP', 'Incorrect verification code.');
    }

    await OtpCodeModel.deleteMany({ email, purpose });
  }

  async signUp(
    input: SignUpInput,
    requestBaseUrl?: string
  ): Promise<SignUpPendingResponse> {
    const email = input.email.toLowerCase().trim();
    const existing = await UserModel.findOne({ email });

    if (existing && existing.isVerified) {
      throw new AppError(
        409,
        'EMAIL_ALREADY_REGISTERED',
        'An account with this email already exists. Please sign in instead.'
      );
    }

    if (existing) {
      existing.name = input.name;
      existing.password = input.password;
      await existing.save();
    } else {
      await UserModel.create({
        name: input.name,
        email,
        password: input.password,
        isVerified: false,
      });
    }

    await this.issueAndSendOtp(email, 'signup', input.name, requestBaseUrl);

    return {
      requiresVerification: true,
      email,
      message: 'Verification code sent to your email.',
    };
  }

  async verifySignUpOtp(input: VerifyOtpInput): Promise<AuthSessionResponse> {
    const email = input.email.toLowerCase().trim();
    const user = await UserModel.findOne({ email });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'No account found for this email.');
    }

    await this.verifyOtpRecord(email, 'signup', input.otp);

    user.isVerified = true;
    user.lastLoginAt = new Date();
    await user.save();

    return {
      token: signUserJwt(user),
      user: toAuthUser(user),
    };
  }

  async resendOtp(
    input: ResendOtpInput,
    requestBaseUrl?: string
  ): Promise<{ message: string }> {
    const email = input.email.toLowerCase().trim();
    const user = await UserModel.findOne({ email });
    if (!user) {
      return {
        message: 'If an account exists for that email, a new code has been sent.',
      };
    }

    if (input.purpose === 'signup' && user.isVerified) {
      throw new AppError(
        400,
        'ALREADY_VERIFIED',
        'This email is already verified. Please sign in.'
      );
    }

    await this.issueAndSendOtp(email, input.purpose, user.name, requestBaseUrl);
    return { message: 'A fresh verification code has been sent to your email.' };
  }

  async login(input: LoginInput): Promise<AuthSessionResponse> {
    const email = input.email.toLowerCase().trim();
    const user = await UserModel.findOne({ email });

    if (!user || user.password !== input.password) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (!user.isVerified) {
      throw new AppError(
        403,
        'EMAIL_NOT_VERIFIED',
        'Please verify your email with the 6-digit OTP code first.'
      );
    }

    user.lastLoginAt = new Date();
    await user.save();

    return {
      token: signUserJwt(user),
      user: toAuthUser(user),
    };
  }

  async forgotPassword(
    input: ForgotPasswordInput,
    requestBaseUrl?: string
  ): Promise<{ message: string }> {
    const email = input.email.toLowerCase().trim();
    const user = await UserModel.findOne({ email });

    if (user) {
      await this.issueAndSendOtp(
        email,
        'reset_password',
        user.name,
        requestBaseUrl
      );
    }

    return {
      message: 'If an account exists for that email, a reset code has been sent.',
    };
  }

  async resetPassword(
    input: ResetPasswordInput
  ): Promise<{ message: string }> {
    const email = input.email.toLowerCase().trim();
    const user = await UserModel.findOne({ email });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'No account found for this email.');
    }

    await this.verifyOtpRecord(email, 'reset_password', input.otp);

    user.password = input.newPassword;
    user.isVerified = true;
    await user.save();

    return { message: 'Password updated successfully. You can now sign in.' };
  }

  async getCurrentUser(ownerId: string): Promise<AuthUser | null> {
    const user = await UserModel.findById(ownerId);
    return user ? toAuthUser(user) : null;
  }
}

