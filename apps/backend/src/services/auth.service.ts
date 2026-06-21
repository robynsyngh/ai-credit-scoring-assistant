import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import type { LoginResponse } from '@credit-scoring/shared-types';
import { env } from '../config/env';
import { UnauthorizedError } from '../utils/errors';

interface AccessTokenPayload {
  sub: string;
}

export class AuthService {
  /** Issue a signed JWT for the given user id after credential check. */
  login(userId: string, password: string): LoginResponse {
    const normalizedUserId = userId.trim();
    if (!normalizedUserId) {
      throw new UnauthorizedError('Invalid credentials');
    }
    if (password !== env.auth.demoPassword) {
      throw new UnauthorizedError('Invalid credentials');
    }

    const signOptions: SignOptions = {
      expiresIn: env.auth.jwtExpiresIn as SignOptions['expiresIn'],
    };
    const token = jwt.sign(
      { sub: normalizedUserId } satisfies AccessTokenPayload,
      env.auth.jwtSecret,
      signOptions,
    );

    const decoded = jwt.decode(token) as JwtPayload | null;
    const expiresAt =
      decoded?.exp != null
        ? new Date(decoded.exp * 1000).toISOString()
        : new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();

    return { token, userId: normalizedUserId, expiresAt };
  }

  /** Verify a bearer token and return the authenticated user id. */
  verifyAccessToken(token: string): string {
    try {
      const payload = jwt.verify(token, env.auth.jwtSecret) as AccessTokenPayload;
      if (!payload.sub?.trim()) {
        throw new UnauthorizedError('Invalid or expired token');
      }
      return payload.sub.trim();
    } catch (err) {
      if (err instanceof UnauthorizedError) throw err;
      throw new UnauthorizedError('Invalid or expired token');
    }
  }
}

export const authService = new AuthService();
