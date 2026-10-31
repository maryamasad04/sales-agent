import { NextFunction, Request, Response } from 'express';
import { AdminRole } from '@prisma/client';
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

/**
 * Server-side Role-Based Authorization Guard.
 * Enforces that the authenticated user possesses one of the explicitly allowed roles.
 * Rejects unauthorized operations with 403 Forbidden.
 */
export function requireRole(allowedRoles: AdminRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(
        ApiError.unauthorized(
          'Authentication required.',
          ApiErrorCode.UNAUTHENTICATED
        )
      );
    }

    const userRole = req.user.role as AdminRole;
    if (!allowedRoles.includes(userRole)) {
      return next(
        ApiError.forbidden(
          `Access denied. Role '${userRole}' is not authorized for this operation. Required role(s): ${allowedRoles.join(', ')}.`,
          ApiErrorCode.FORBIDDEN
        )
      );
    }

    next();
  };
}

// Role authorization sets based on documented business permissions:
// 1. Read operations: Permitted for all authenticated administrative roles
export const allowAllRoles = requireRole([
  AdminRole.ADMIN,
  AdminRole.APPROVER,
  AdminRole.PREPARER,
  AdminRole.VIEWER,
]);

// 2. Operational write operations: Permitted for ADMIN and PREPARER (VIEWER and APPROVER cannot draft operational master data)
export const allowWriteRoles = requireRole([
  AdminRole.ADMIN,
  AdminRole.PREPARER,
]);

// 3. Sensitive approval, publishing, and payout operations: Permitted for ADMIN and APPROVER
export const allowApprovalRoles = requireRole([
  AdminRole.ADMIN,
  AdminRole.APPROVER,
]);

// 4. Privileged administrative operations: Restricted to ADMIN exclusively
export const allowAdminOnly = requireRole([
  AdminRole.ADMIN,
]);

// 5. Audit trail viewing: Accessible to ADMIN, APPROVER, and VIEWER (auditors)
export const allowAuditRoles = requireRole([
  AdminRole.ADMIN,
  AdminRole.APPROVER,
  AdminRole.VIEWER,
]);

// 6. Preview operations: Permitted for ADMIN, APPROVER, and PREPARER
export const allowPreviewRoles = requireRole([
  AdminRole.ADMIN,
  AdminRole.APPROVER,
  AdminRole.PREPARER,
]);

