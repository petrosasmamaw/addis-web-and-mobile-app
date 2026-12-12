import bcrypt from 'bcryptjs';
import type pg from 'pg';
import { config } from '../../config/env.js';
import { pool, type Queryable } from '../../db/pool.js';
import { tx } from '../../db/tx.js';
import { bustAuthUserCache } from '../../middleware/auth.js';
import type { Role } from '../../types/auth.js';
import { AppError } from '../../utils/AppError.js';
import { hashToken, newRefreshToken, refreshExpiry, signAccessToken } from '../../utils/tokens.js';
import * as electricians from '../electricians/repository.js';
import * as shops from '../shops/repository.js';
import type { MeDto } from '../users/dto.js';
import * as users from '../users/repository.js';
import { buildMe } from '../users/service.js';
import * as tokens from './repository.js';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterCustomerInput,
  RegisterElectricianInput,
  RegisterShopInput,
  UpdateMeInput,
} from './schema.js';

export interface ClientInfo {
  userAgent?: string | undefined;
  ip?: string | undefined;
}

export interface Session {
  user: MeDto;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

const BAD_LOGIN = 'Phone number or password is incorrect';
const SESSION_EXPIRED = 'Your session has expired, please log in again';

/** Compared against when the phone is unknown, so both cases take the same time. */
let dummyHash: string | undefined;
async function getDummyHash(): Promise<string> {
  dummyHash ??= await bcrypt.hash('not-a-real-password-1', config.BCRYPT_ROUNDS);
  return dummyHash;
}

async function startSession(db: Queryable, user: users.UserRow, client: ClientInfo): Promise<Session> {
  const refreshToken = newRefreshToken();
  const refreshExpiresAt = refreshExpiry();
  await tokens.insert(db, {
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    expiresAt: refreshExpiresAt,
    userAgent: client.userAgent,
    ip: client.ip,
  });
  return {
    user: await buildMe(db, user),
    accessToken: signAccessToken({ id: user.id, role: user.role }),
    refreshToken,
    refreshExpiresAt,
  };
}

type RegisterInput =
  | { role: 'customer'; data: RegisterCustomerInput }
  | { role: 'shop'; data: RegisterShopInput }
  | { role: 'electrician'; data: RegisterElectricianInput };

/** User + shop/profile + first session, all in one transaction. */
export async function register(input: RegisterInput, client: ClientInfo): Promise<Session> {
  const { data } = input;
  const role: Role = input.role;
  const passwordHash = await bcrypt.hash(data.password, config.BCRYPT_ROUNDS);

  return tx(async (db: pg.PoolClient) => {
    if (await users.phoneExists(db, data.phone)) {
      throw AppError.conflict('An account with this phone number already exists');
    }
    const user = await users.insert(db, {
      role,
      fullName: data.fullName,
      phone: data.phone,
      passwordHash,
      email: data.email,
      telegramUsername: data.telegramUsername,
      address: data.address,
      city: input.role === 'customer' ? null : input.data.city,
    });

    if (input.role === 'shop') {
      await shops.insert(db, {
        ownerId: user.id,
        name: input.data.shopName,
        city: input.data.city,
        description: input.data.description,
      });
    } else if (input.role === 'electrician') {
      await electricians.insert(db, user.id);
    }

    await users.touchLastLogin(db, user.id);
    return startSession(db, { ...user, last_login_at: new Date() }, client);
  });
}

export async function login(input: LoginInput, client: ClientInfo): Promise<Session> {
  const user = await users.findByPhone(pool, input.phone);
  const valid = await bcrypt.compare(input.password, user?.password_hash ?? (await getDummyHash()));
  if (!user || !valid) throw AppError.unauthenticated(BAD_LOGIN);
  if (!user.is_active) throw AppError.forbidden('This account has been deactivated. Contact support.');

  return tx(async (db) => {
    await users.touchLastLogin(db, user.id);
    return startSession(db, { ...user, last_login_at: new Date() }, client);
  });
}

/**
 * Rotates the refresh token. Reusing a token that was already rotated or revoked
 * means it may have been stolen: every session of that user is revoked.
 */
export async function refresh(rawToken: string | undefined, client: ClientInfo): Promise<Session> {
  if (!rawToken) throw AppError.unauthenticated(SESSION_EXPIRED);

  // The transaction must COMMIT the revocations, so failures are returned, not thrown, inside it.
  const result = await tx(async (db) => {
    const row = await tokens.findByHashForUpdate(db, hashToken(rawToken));
    if (!row) return null;
    if (row.revoked_at) {
      await tokens.revokeAllForUser(db, row.user_id);
      return null;
    }
    await tokens.revoke(db, row.id);
    if (row.expires_at.getTime() <= Date.now()) return null;

    const user = await users.findById(db, row.user_id);
    if (!user?.is_active) return null;
    return startSession(db, user, client);
  });

  if (!result) throw AppError.unauthenticated(SESSION_EXPIRED);
  return result;
}

export async function logout(userId: string, rawToken: string | undefined): Promise<void> {
  if (rawToken) await tokens.revokeByHash(pool, hashToken(rawToken), userId);
}

export async function me(userId: string): Promise<MeDto> {
  const user = await users.findById(pool, userId);
  if (!user) throw AppError.unauthenticated();
  return buildMe(pool, user);
}

export async function updateMe(userId: string, input: UpdateMeInput): Promise<MeDto> {
  const user = await users.updateProfile(pool, userId, input);
  if (!user) throw AppError.unauthenticated();
  return buildMe(pool, user);
}

/** Changes the password and logs out every other session (the current one is kept). */
export async function changePassword(
  userId: string,
  input: ChangePasswordInput,
  currentRefreshToken: string | undefined,
): Promise<void> {
  const user = await users.findById(pool, userId);
  if (!user) throw AppError.unauthenticated();
  if (!(await bcrypt.compare(input.currentPassword, user.password_hash))) {
    throw AppError.validation('Current password is incorrect', [
      { field: 'currentPassword', message: 'Current password is incorrect' },
    ]);
  }
  const hash = await bcrypt.hash(input.newPassword, config.BCRYPT_ROUNDS);
  await tx(async (db) => {
    await users.setPasswordHash(db, userId, hash);
    await tokens.revokeAllForUser(db, userId, currentRefreshToken ? hashToken(currentRefreshToken) : undefined);
  });
  bustAuthUserCache(userId);
}
