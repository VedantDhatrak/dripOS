import { z } from 'zod';

export const OtpPurposeSchema = z.enum(['signup', 'reset_password']);
export type OtpPurpose = z.infer<typeof OtpPurposeSchema>;

export const SignUpInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(128),
});
export type SignUpInput = z.infer<typeof SignUpInputSchema>;

export const VerifyOtpInputSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
});
export type VerifyOtpInput = z.infer<typeof VerifyOtpInputSchema>;

export const ResendOtpInputSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  purpose: OtpPurposeSchema,
});
export type ResendOtpInput = z.infer<typeof ResendOtpInputSchema>;

export const LoginInputSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(128),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

export const ForgotPasswordInputSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordInputSchema>;

export const ResetPasswordInputSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  newPassword: z.string().min(6).max(128),
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordInputSchema>;

export const AuthUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  isVerified: z.boolean(),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

export const AuthSessionResponseSchema = z.object({
  token: z.string(),
  user: AuthUserSchema,
});
export type AuthSessionResponse = z.infer<typeof AuthSessionResponseSchema>;

export const SignUpPendingResponseSchema = z.object({
  requiresVerification: z.literal(true),
  email: z.string().email(),
  message: z.string(),
});
export type SignUpPendingResponse = z.infer<typeof SignUpPendingResponseSchema>;

