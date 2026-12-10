import { Router, type Request } from 'express';
import {
  ForgotPasswordInputSchema,
  LoginInputSchema,
  ResendOtpInputSchema,
  ResetPasswordInputSchema,
  SignUpInputSchema,
  VerifyOtpInputSchema,
} from '@dripos/shared';
import { env } from '../../config/env';
import { getOwnerId, requirePersonalAuth } from '../../middleware/auth';
import { authEndpointLimiter } from '../../middleware/rateLimit';
import { validateRequest } from '../../middleware/validate';
import type { AuthService } from './auth.service';
import { buildOtpCopyPageHtml } from './emailTemplates';

function getRequestBaseUrl(req: Request): string {
  const proto = req.protocol || 'http';
  const host = req.get('host');
  return host ? `${proto}://${host}` : '';
}

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();

  router.get('/otp-copy', (req, res) => {
    const rawCode = String(req.query.code ?? '').replace(/\D/g, '').slice(0, 6);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(buildOtpCopyPageHtml(rawCode || '000000'));
  });

  router.post(
    '/signup',
    authEndpointLimiter,
    validateRequest({ body: SignUpInputSchema }),
    async (req, res, next) => {
      try {
        const result = await authService.signUp(
          req.body,
          getRequestBaseUrl(req)
        );
        res.status(202).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/verify-signup-otp',
    authEndpointLimiter,
    validateRequest({ body: VerifyOtpInputSchema }),
    async (req, res, next) => {
      try {
        const session = await authService.verifySignUpOtp(req.body);
        res.status(200).json(session);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/resend-otp',
    authEndpointLimiter,
    validateRequest({ body: ResendOtpInputSchema }),
    async (req, res, next) => {
      try {
        const result = await authService.resendOtp(
          req.body,
          getRequestBaseUrl(req)
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/login',
    authEndpointLimiter,
    validateRequest({ body: LoginInputSchema }),
    async (req, res, next) => {
      try {
        const session = await authService.login(req.body);
        res.status(200).json(session);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/forgot-password',
    authEndpointLimiter,
    validateRequest({ body: ForgotPasswordInputSchema }),
    async (req, res, next) => {
      try {
        const result = await authService.forgotPassword(
          req.body,
          getRequestBaseUrl(req)
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/reset-password',
    authEndpointLimiter,
    validateRequest({ body: ResetPasswordInputSchema }),
    async (req, res, next) => {
      try {
        const result = await authService.resetPassword(req.body);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/me', requirePersonalAuth, async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      if (ownerId === env.PERSONAL_OWNER_ID) {
        res.status(200).json({
          user: {
            id: ownerId,
            name: 'Personal Owner',
            email: env.FROM_EMAIL || 'personal@dripos.app',
            isVerified: true,
          },
        });
        return;
      }

      const user = await authService.getCurrentUser(ownerId);
      if (!user) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'User session is no longer valid',
        });
        return;
      }

      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

