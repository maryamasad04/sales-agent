import { NextFunction, Request, Response } from 'express';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { AuthService, FormattedAdminProfile } from './auth.service';

declare global {
  namespace Express {
    interface Request {
      user?: FormattedAdminProfile;
    }
  }
}

export function createAuthMiddleware(authService: AuthService) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      const sessionHeader = req.headers['x-session-token'];

      let token: string | undefined;

      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7).trim();
      } else if (typeof sessionHeader === 'string') {
        token = sessionHeader.trim();
      }

      if (!token) {
        throw ApiError.unauthorized(
          'Authentication required. Please provide a valid Bearer token or x-session-token header.',
          ApiErrorCode.UNAUTHENTICATED
        );
      }

      const admin = await authService.validateSession(token);
      req.user = admin;
      next();
    } catch (error) {
      next(error);
    }
  };
}
