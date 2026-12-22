import { asyncHandler } from '../utils/asyncHandler.js';
import * as familyService from '../services/familyService.js';
import { env } from '../config/env.js';

const FAMILY_COOKIE_NAME = 'br_family_refresh';
// Frontend and API are on different sites in production, so the refresh cookie must be
// SameSite=None (same rule as the staff cookie) or the browser drops it on reload.
const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
  secure: env.NODE_ENV === 'production',
  path: '/api/family/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const getFamilyDemoStatus = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: { demoLoginEnabled: Boolean(env.DEMO_LOGIN_ENABLED) } });
});

export const postAcceptInvite = asyncHandler(async (req, res) => {
  const result = await familyService.acceptFamilyInvite({
    ...req.body,
    userAgent: req.get('user-agent'),
    ipAddress: req.ip,
  });
  res.cookie(FAMILY_COOKIE_NAME, result.refreshToken, COOKIE_OPTIONS);
  res.json({ success: true, data: { accessToken: result.accessToken, familyAccount: result.familyAccount } });
});

export const postFamilyLogin = asyncHandler(async (req, res) => {
  const result = await familyService.loginFamily({
    ...req.body,
    userAgent: req.get('user-agent'),
    ipAddress: req.ip,
  });
  res.cookie(FAMILY_COOKIE_NAME, result.refreshToken, COOKIE_OPTIONS);
  res.json({ success: true, data: { accessToken: result.accessToken, familyAccount: result.familyAccount } });
});

export const postFamilyDemoLogin = asyncHandler(async (req, res) => {
  const result = await familyService.loginFamilyDemo({
    userAgent: req.get('user-agent'),
    ipAddress: req.ip,
  });
  res.cookie(FAMILY_COOKIE_NAME, result.refreshToken, COOKIE_OPTIONS);
  res.json({ success: true, data: { accessToken: result.accessToken, familyAccount: result.familyAccount } });
});

export const postFamilyResetPassword = asyncHandler(async (req, res) => {
  const data = await familyService.resetFamilyPassword(req.body);
  res.json({ success: true, data });
});

export const postFamilyRefresh = asyncHandler(async (req, res) => {
  const result = await familyService.refreshFamilySession({
    rawRefreshToken: req.cookies?.[FAMILY_COOKIE_NAME],
    userAgent: req.get('user-agent'),
    ipAddress: req.ip,
  });
  res.cookie(FAMILY_COOKIE_NAME, result.refreshToken, COOKIE_OPTIONS);
  res.json({ success: true, data: { accessToken: result.accessToken, familyAccount: result.familyAccount } });
});

export const postFamilyLogout = asyncHandler(async (req, res) => {
  await familyService.logoutFamily(req.cookies?.[FAMILY_COOKIE_NAME]);
  res.clearCookie(FAMILY_COOKIE_NAME, { ...COOKIE_OPTIONS, maxAge: undefined });
  res.json({ success: true, data: { message: 'Signed out.' } });
});

export const getFamilyMe = asyncHandler(async (req, res) => {
  const me = await familyService.getFamilyMe(req.familyAccount.id);
  res.json({ success: true, data: { familyAccount: me } });
});

export const patchFamilyProfile = asyncHandler(async (req, res) => {
  const profile = await familyService.updateFamilyProfile(req.familyAccount.id, req.body);
  res.json({ success: true, data: { profile } });
});

export const getFamilyDashboard = asyncHandler(async (req, res) => {
  const data = await familyService.getFamilyDashboard(req.familyAccount.id);
  res.json({ success: true, data });
});

export const getFamilyNotifications = asyncHandler(async (req, res) => {
  const items = await familyService.listFamilyNotifications(req.familyAccount.id);
  res.json({ success: true, data: { items } });
});

export const patchFamilyNotificationRead = asyncHandler(async (req, res) => {
  const item = await familyService.markNotificationRead(req.familyAccount.id, req.params.id);
  res.json({ success: true, data: { item } });
});

export const getFamilyCareUpdates = asyncHandler(async (req, res) => {
  const items = await familyService.listPublishedCareUpdates(req.params.serviceUserId);
  res.json({ success: true, data: { items } });
});

export const getFamilyCarePlans = asyncHandler(async (req, res) => {
  const items = await familyService.listApprovedCarePlanShares(req.params.serviceUserId);
  res.json({ success: true, data: { items } });
});

export const getFamilyAppointments = asyncHandler(async (req, res) => {
  const items = await familyService.listFamilyAppointments(req.params.serviceUserId);
  res.json({ success: true, data: { items } });
});

export const getFamilyActivities = asyncHandler(async (req, res) => {
  const items = await familyService.listFamilyActivities(req.params.serviceUserId);
  res.json({ success: true, data: { items } });
});

export const getFamilyDocuments = asyncHandler(async (req, res) => {
  const items = await familyService.listFamilyDocuments(req.params.serviceUserId);
  res.json({ success: true, data: { items } });
});

export const getFamilyDocumentUrl = asyncHandler(async (req, res) => {
  const data = await familyService.familyGetDocumentUrl({
    serviceUserId: req.params.serviceUserId,
    docId: req.params.docId,
    familyAccountId: req.familyAccount.id,
    customStorage: req.app.locals.storage,
  });
  res.json({ success: true, data });
});

export const postStaffFamilyDocument = asyncHandler(async (req, res) => {
  const item = await familyService.staffUploadFamilyDocument({
    serviceUserId: req.params.serviceUserId,
    body: req.body,
    file: req.file,
    actor: req.user,
    customStorage: req.app.locals.storage,
  });
  res.status(201).json({ success: true, data: { item } });
});

export const getStaffFamilyDocuments = asyncHandler(async (req, res) => {
  const items = await familyService.staffListFamilyDocuments(req.params.serviceUserId, req.user);
  res.json({ success: true, data: { items } });
});

export const patchStaffPublishFamilyDocument = asyncHandler(async (req, res) => {
  const item = await familyService.staffPublishFamilyDocument(req.params.id, req.user);
  res.json({ success: true, data: { item } });
});

export const patchStaffWithdrawFamilyDocument = asyncHandler(async (req, res) => {
  const item = await familyService.staffWithdrawFamilyDocument(req.params.id, req.user);
  res.json({ success: true, data: { item } });
});

export const getStaffFamilyDocumentUrl = asyncHandler(async (req, res) => {
  const data = await familyService.staffGetFamilyDocumentUrl(
    req.params.id,
    req.user,
    req.app.locals.storage
  );
  res.json({ success: true, data });
});

export const getFamilyConversations = asyncHandler(async (req, res) => {
  const items = await familyService.listFamilyConversations(req.familyLink.id);
  res.json({ success: true, data: { items } });
});

export const postFamilyConversation = asyncHandler(async (req, res) => {
  const data = await familyService.createFamilyConversation({
    serviceUserId: req.params.serviceUserId,
    linkId: req.familyLink.id,
    familyAccountId: req.familyAccount.id,
    subject: req.body.subject,
    body: req.body.body,
  });
  res.status(201).json({ success: true, data });
});

export const getFamilyMessages = asyncHandler(async (req, res) => {
  const items = await familyService.listFamilyMessages({
    convId: req.params.convId,
    linkId: req.familyLink.id,
    serviceUserId: req.params.serviceUserId,
  });
  res.json({ success: true, data: { items } });
});

export const postFamilyMessage = asyncHandler(async (req, res) => {
  const message = await familyService.sendFamilyMessage({
    convId: req.params.convId,
    linkId: req.familyLink.id,
    serviceUserId: req.params.serviceUserId,
    familyAccountId: req.familyAccount.id,
    body: req.body.body,
  });
  res.status(201).json({ success: true, data: { message } });
});

export const getFamilyFeedback = asyncHandler(async (req, res) => {
  const items = await familyService.listFamilyFeedback({
    linkId: req.familyLink.id,
    types: ['COMPLIMENT', 'SUGGESTION'],
  });
  res.json({ success: true, data: { items } });
});

export const postFamilyFeedback = asyncHandler(async (req, res) => {
  const item = await familyService.createFamilyFeedback({
    serviceUserId: req.params.serviceUserId,
    linkId: req.familyLink.id,
    familyAccountId: req.familyAccount.id,
    data: req.body,
  });
  res.status(201).json({ success: true, data: { item } });
});

export const getFamilyConcerns = asyncHandler(async (req, res) => {
  const items = await familyService.listFamilyFeedback({
    linkId: req.familyLink.id,
    types: ['QUESTION', 'CONCERN'],
  });
  res.json({ success: true, data: { items } });
});

// Staff Governance Controllers
export const getStaffAllFamilyLinks = asyncHandler(async (req, res) => {
  const result = await familyService.staffListAllFamilyLinks(req.query, req.user);
  res.json({ success: true, data: result.items, meta: result.pagination });
});

export const getStaffFamilyLinks = asyncHandler(async (req, res) => {
  const items = await familyService.staffListServiceUserFamilyLinks(req.params.serviceUserId, req.user);
  res.json({ success: true, data: { items } });
});

export const postStaffFamilyLink = asyncHandler(async (req, res) => {
  const data = await familyService.staffCreateFamilyLink(req.params.serviceUserId, req.body, req.user);
  res.status(201).json({ success: true, data });
});

export const postStaffResendInvite = asyncHandler(async (req, res) => {
  const data = await familyService.staffResendFamilyInvite(req.params.linkId, req.user);
  res.status(201).json({ success: true, data });
});

export const postStaffResetLink = asyncHandler(async (req, res) => {
  const data = await familyService.staffCreateFamilyPasswordResetLink(req.params.linkId, req.user);
  res.status(201).json({ success: true, data });
});

export const postStaffRecordConsent = asyncHandler(async (req, res) => {
  const record = await familyService.staffRecordConsent(req.params.linkId, req.body, req.user);
  res.status(201).json({ success: true, data: { record } });
});

export const putStaffPermissions = asyncHandler(async (req, res) => {
  const items = await familyService.staffUpdatePermissions(req.params.linkId, req.body.permissions, req.user);
  res.json({ success: true, data: { items } });
});

export const postStaffCareUpdate = asyncHandler(async (req, res) => {
  const item = await familyService.staffCreateCareUpdate(req.params.serviceUserId, req.body, req.user);
  res.status(201).json({ success: true, data: { item } });
});

export const postStaffCarePlanShare = asyncHandler(async (req, res) => {
  const item = await familyService.staffCreateCarePlanShare(req.params.serviceUserId, req.body, req.user);
  res.status(201).json({ success: true, data: { item } });
});

export const getStaffFamilyInbox = asyncHandler(async (req, res) => {
  const items = await familyService.staffListInbox(req.user);
  res.json({ success: true, data: { items } });
});

export const getStaffFamilyConversation = asyncHandler(async (req, res) => {
  const conversation = await familyService.staffGetConversation(req.params.id, req.user);
  res.json({ success: true, data: { conversation } });
});

export const postStaffReply = asyncHandler(async (req, res) => {
  const message = await familyService.staffReplyConversation(req.params.id, req.body.body, req.user);
  res.status(201).json({ success: true, data: { message } });
});

export const getStaffFeedbackList = asyncHandler(async (req, res) => {
  const items = await familyService.staffListFeedback(req.user);
  res.json({ success: true, data: { items } });
});

export const patchStaffFeedback = asyncHandler(async (req, res) => {
  const item = await familyService.staffRespondFeedback(req.params.id, req.body, req.user);
  res.json({ success: true, data: { item } });
});
