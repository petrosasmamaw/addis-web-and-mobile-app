import type { CookieOptions, Request, Response } from 'express';
import { config } from '../../config/env.js';
import { currentUser } from '../../middleware/auth.js';
import { body } from '../../middleware/validate.js';
import { ok } from '../../utils/response.js';
import * as schema from './schema.js';
import * as auth from './service.js';

const cookiePath = `${config.API_PREFIX}/auth`;

function cookieOptions(expires?: Date): CookieOptions {
  return {
    httpOnly: true,
    sameSite: config.COOKIE_SAMESITE,
    secure: config.COOKIE_SECURE,
    path: cookiePath,
    ...(expires ? { expires } : {}),
  };
}

const isMobile = (req: Request) => req.get('x-client')?.toLowerCase() === 'mobile';

const clientInfo = (req: Request): auth.ClientInfo => ({ userAgent: req.get('user-agent'), ip: req.ip });

/** Web: refresh token in an httpOnly cookie. Mobile (X-Client: mobile): in the body. */
function sendSession(req: Request, res: Response, session: auth.Session, status = 200) {
  if (isMobile(req)) {
    return ok(res, { user: session.user, accessToken: session.accessToken, refreshToken: session.refreshToken }, undefined, status);
  }
  res.cookie(config.REFRESH_COOKIE_NAME, session.refreshToken, cookieOptions(session.refreshExpiresAt));
  return ok(res, { user: session.user, accessToken: session.accessToken }, undefined, status);
}

function incomingRefreshToken(req: Request): string | undefined {
  const fromCookie: unknown = req.cookies?.[config.REFRESH_COOKIE_NAME];
  if (typeof fromCookie === 'string' && fromCookie) return fromCookie;
  return body(req, schema.refreshSchema).refreshToken;
}

export async function registerCustomer(req: Request, res: Response) {
  const data = body(req, schema.registerCustomerSchema);
  sendSession(req, res, await auth.register({ role: 'customer', data }, clientInfo(req)), 201);
}

export async function registerShop(req: Request, res: Response) {
  const data = body(req, schema.registerShopSchema);
  sendSession(req, res, await auth.register({ role: 'shop', data }, clientInfo(req)), 201);
}

export async function registerElectrician(req: Request, res: Response) {
  const data = body(req, schema.registerElectricianSchema);
  sendSession(req, res, await auth.register({ role: 'electrician', data }, clientInfo(req)), 201);
}

export async function login(req: Request, res: Response) {
  const data = body(req, schema.loginSchema);
  sendSession(req, res, await auth.login(data, clientInfo(req)));
}

export async function refresh(req: Request, res: Response) {
  try {
    sendSession(req, res, await auth.refresh(incomingRefreshToken(req), clientInfo(req)));
  } catch (err) {
    res.clearCookie(config.REFRESH_COOKIE_NAME, cookieOptions());
    throw err;
  }
}

export async function logout(req: Request, res: Response) {
  await auth.logout(currentUser(req).id, incomingRefreshToken(req));
  res.clearCookie(config.REFRESH_COOKIE_NAME, cookieOptions());
  ok(res, { loggedOut: true });
}

export async function me(req: Request, res: Response) {
  ok(res, await auth.me(currentUser(req).id));
}

export async function updateMe(req: Request, res: Response) {
  const data = body(req, schema.updateMeSchema);
  ok(res, await auth.updateMe(currentUser(req).id, data));
}

export async function changePassword(req: Request, res: Response) {
  const data = body(req, schema.changePasswordSchema);
  const token: unknown = req.cookies?.[config.REFRESH_COOKIE_NAME];
  await auth.changePassword(currentUser(req).id, data, typeof token === 'string' ? token : undefined);
  ok(res, { passwordChanged: true });
}
