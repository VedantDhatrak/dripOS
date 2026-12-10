import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { OtpCodeModel } from '../src/models/otpCode.model';
import { UserModel } from '../src/models/user.model';
import { MockAIProvider } from '../src/modules/ai/mockProvider';
import { MockEmailSender } from '../src/modules/auth/mailer';

describe('Phase 7 Part-B Auth, SMTP OTP & Reset Password Integration', () => {
  let mongoServer: MongoMemoryServer;
  const emailSender = new MockEmailSender();
  const app = createApp({
    aiProvider: new MockAIProvider(),
    emailSender,
  });

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create({
      instance: { launchTimeout: 30000 },
    });
    await connectDatabase(mongoServer.getUri());
  }, 40000);

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    emailSender.sentEmails = [];
    await Promise.all([UserModel.deleteMany({}), OtpCodeModel.deleteMany({})]);
  });

  it('signs up with 6-digit OTP email (with Copy OTP Code button), verifies, issues JWT, and protects routes', async () => {
    const signupRes = await request(app).post('/api/v1/auth/signup').send({
      name: 'Vedant',
      email: 'vedant@example.com',
      password: 'password123',
    });

    expect(signupRes.status).toBe(202);
    expect(signupRes.body.requiresVerification).toBe(true);
    expect(emailSender.sentEmails).toHaveLength(1);

    const captured = emailSender.sentEmails[0];
    expect(captured.purpose).toBe('signup');
    expect(captured.otp).toMatch(/^\d{6}$/);
    expect(captured.html).toContain('Copy OTP Code');
    expect(captured.html).toContain(captured.otp);

    // Unverified user cannot log in yet
    const unverifiedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'vedant@example.com',
      password: 'password123',
    });
    expect(unverifiedLogin.status).toBe(403);
    expect(unverifiedLogin.body.error).toBe('EMAIL_NOT_VERIFIED');

    // Wrong OTP fails
    const badOtp = await request(app)
      .post('/api/v1/auth/verify-signup-otp')
      .send({
        email: 'vedant@example.com',
        otp: captured.otp === '000000' ? '111111' : '000000',
      });
    expect(badOtp.status).toBe(400);
    expect(badOtp.body.error).toBe('INVALID_OTP');

    // Correct OTP verifies and issues JWT
    const verifyRes = await request(app)
      .post('/api/v1/auth/verify-signup-otp')
      .send({
        email: 'vedant@example.com',
        otp: captured.otp,
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.token).toBeTruthy();
    expect(verifyRes.body.user.isVerified).toBe(true);

    // Password is stored visibly in DB as requested
    const dbUser = await UserModel.findOne({ email: 'vedant@example.com' }).lean();
    expect(dbUser?.password).toBe('password123');

    const jwtToken = verifyRes.body.token as string;
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${jwtToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('vedant@example.com');

    // Protected wardrobe route works with the issued JWT
    const itemsRes = await request(app)
      .get('/api/v1/items')
      .set('Authorization', `Bearer ${jwtToken}`);
    expect(itemsRes.status).toBe(200);
  });

  it('supports forgot-password and reset-password via OTP email', async () => {
    await UserModel.create({
      name: 'Vedant',
      email: 'reset@example.com',
      password: 'oldpassword',
      isVerified: true,
    });

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'reset@example.com' });
    expect(forgotRes.status).toBe(200);
    expect(emailSender.sentEmails).toHaveLength(1);

    const resetOtp = emailSender.sentEmails[0].otp;
    expect(emailSender.sentEmails[0].purpose).toBe('reset_password');
    expect(emailSender.sentEmails[0].html).toContain('Copy OTP Code');

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        email: 'reset@example.com',
        otp: resetOtp,
        newPassword: 'newpassword99',
      });
    expect(resetRes.status).toBe(200);

    const oldLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'reset@example.com',
      password: 'oldpassword',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'reset@example.com',
      password: 'newpassword99',
    });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.token).toBeTruthy();
  });
});

