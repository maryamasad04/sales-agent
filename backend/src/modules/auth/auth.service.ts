import { randomBytes } from 'crypto';
import { AdminStatus } from '@prisma/client';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAuthRepository } from './auth.repository';
import { LoginDto } from './auth.validation';
import { hashSessionToken, verifyPassword } from './password.util';

export interface FormattedAdminProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  status: string;
}

export interface LoginResult {
  token: string;
  expiresAt: string;
  admin: FormattedAdminProfile;
}

export class AuthService {
  constructor(private readonly authRepo: IAuthRepository) {}

  public formatAdmin(admin: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    status: string;
  }): FormattedAdminProfile {
    return {
      id: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
      role: admin.role,
      status: admin.status,
    };
  }

  async login(
    dto: LoginDto,
    meta?: { userAgentSummary?: string; ipAddress?: string }
  ): Promise<LoginResult> {
    const admin = await this.authRepo.findAdminByEmail(dto.email);
    if (!admin) {
      throw ApiError.unauthorized('Invalid email or password.', ApiErrorCode.UNAUTHENTICATED);
    }

    const now = new Date();
    if (admin.lockoutUntil && admin.lockoutUntil > now) {
      const waitMinutes = Math.ceil((admin.lockoutUntil.getTime() - now.getTime()) / 60000);
      throw ApiError.forbidden(
        `Account is temporarily locked due to multiple failed login attempts. Please try again in ${waitMinutes} minute(s).`,
        ApiErrorCode.FORBIDDEN
      );
    }

    if (admin.status !== AdminStatus.ACTIVE) {
      throw ApiError.forbidden(
        `Account status is '${admin.status}'. Access is restricted.`,
        ApiErrorCode.FORBIDDEN
      );
    }

    const isValid = verifyPassword(dto.password, admin.passwordHash);
    if (!isValid) {
      const attempts = admin.failedLoginAttempts + 1;
      const updateData: Record<string, unknown> = { failedLoginAttempts: attempts };

      if (attempts >= 5) {
        // Lock account for 15 minutes
        updateData.lockoutUntil = new Date(Date.now() + 15 * 60 * 1000);
      }

      await this.authRepo.updateAdmin(admin.id, updateData);
      throw ApiError.unauthorized('Invalid email or password.', ApiErrorCode.UNAUTHENTICATED);
    }

    // Success -> Reset lockout and failed attempts
    await this.authRepo.updateAdmin(admin.id, {
      failedLoginAttempts: 0,
      lockoutUntil: null,
      lastLoginAt: now,
    });

    // Create session (24 hour expiration)
    const rawToken = randomBytes(32).toString('hex');
    const sessionTokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.authRepo.createSession({
      adminId: admin.id,
      sessionTokenHash,
      expiresAt,
      userAgentSummary: meta?.userAgentSummary,
      ipAddress: meta?.ipAddress,
    });

    return {
      token: rawToken,
      expiresAt: expiresAt.toISOString(),
      admin: this.formatAdmin(admin),
    };
  }

  async validateSession(rawToken: string): Promise<FormattedAdminProfile> {
    const sessionTokenHash = hashSessionToken(rawToken);
    const session = await this.authRepo.findSessionByHash(sessionTokenHash);

    if (!session || session.isRevoked || session.expiresAt <= new Date()) {
      throw ApiError.unauthorized(
        'Session is invalid, expired, or revoked. Please log in again.',
        ApiErrorCode.UNAUTHENTICATED
      );
    }

    if (session.administrator.status !== AdminStatus.ACTIVE) {
      throw ApiError.forbidden(
        `Administrator account is '${session.administrator.status}'.`,
        ApiErrorCode.FORBIDDEN
      );
    }

    return this.formatAdmin(session.administrator);
  }

  async logout(rawToken: string): Promise<void> {
    const sessionTokenHash = hashSessionToken(rawToken);
    await this.authRepo.revokeSession(sessionTokenHash);
  }
}
