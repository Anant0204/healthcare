import { getPrismaClient } from '../config/prisma.js';
import { getRefreshCookieOptions, REFRESH_COOKIE_NAME } from '../utils/cookies.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  changeOwnPassword,
  loginDemoUser,
  loginUser,
  logoutUser,
  refreshUserSession,
} from '../services/authService.js';

export const login = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const result = await loginUser(
    {
      email: req.body.email,
      password: req.body.password,
      userAgent: req.get('user-agent'),
      ipAddress: req.ip,
    },
    prisma
  );

  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    getRefreshCookieOptions(result.refreshMaxAgeMs)
  );

  res.status(200).json({
    success: true,
    data: {
      accessToken: result.accessToken,
      user: result.user,
    },
  });
});

export const demoLogin = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const result = await loginDemoUser(
    {
      role: req.body.role,
      userAgent: req.get('user-agent'),
      ipAddress: req.ip,
    },
    prisma,
    req.app.locals.demoConfig
  );

  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    getRefreshCookieOptions(result.refreshMaxAgeMs)
  );

  res.status(200).json({
    success: true,
    data: {
      accessToken: result.accessToken,
      user: result.user,
    },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

  const result = await refreshUserSession(
    {
      rawRefreshToken,
      userAgent: req.get('user-agent'),
      ipAddress: req.ip,
    },
    prisma,
    req.app.locals.demoConfig
  );

  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    getRefreshCookieOptions(result.refreshMaxAgeMs)
  );

  res.status(200).json({
    success: true,
    data: {
      accessToken: result.accessToken,
      user: result.user,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

  await logoutUser({ rawRefreshToken }, prisma);

  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());

  res.status(200).json({
    success: true,
    data: { message: 'Signed out successfully.' },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  await changeOwnPassword(
    {
      userId: req.user.id,
      currentPassword: req.body.currentPassword,
      newPassword: req.body.newPassword,
      rawRefreshToken: req.cookies?.[REFRESH_COOKIE_NAME],
    },
    prisma
  );
  res.status(200).json({ success: true, data: { message: 'Password changed successfully.' } });
});

export const me = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
});

