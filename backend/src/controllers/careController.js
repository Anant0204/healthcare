import { getPrismaClient } from '../config/prisma.js';

const prisma = getPrismaClient();
import { asyncHandler } from '../utils/asyncHandler.js';
import * as careService from '../services/careService.js';

export const getAuthorisedServiceUsers = asyncHandler(async (req, res) => {
  const items = await careService.listAuthorisedServiceUsers(req.user, prisma);
  res.json({ success: true, data: { items } });
});

export const getOtherCareRecords = asyncHandler(async (req, res) => {
  const data = await careService.listOtherCareRecordsForDailyNotes(req.query, req.user, prisma);
  res.json({ success: true, data });
});

export const getServiceUserContext = asyncHandler(async (req, res) => {
  const data = await careService.getServiceUserCareContext(req.params.serviceUserId, req.user, prisma);
  res.json({ success: true, data });
});

export const getFoodNutritionList = asyncHandler(async (req, res) => {
  const result = await careService.listFoodNutrition(req.query, req.user, prisma);
  res.json({ success: true, data: result.items, meta: result.pagination });
});

export const postFoodNutrition = asyncHandler(async (req, res) => {
  const record = await careService.createFoodNutrition(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { record } });
});

export const getClinicalObservations = asyncHandler(async (req, res) => {
  const result = await careService.listClinicalObservations(req.query, req.user, prisma);
  res.json({ success: true, data: result.items, meta: result.pagination });
});

export const postClinicalObservation = asyncHandler(async (req, res) => {
  const record = await careService.createClinicalObservation(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { record } });
});

export const getPersonalCareList = asyncHandler(async (req, res) => {
  const result = await careService.listPersonalCare(req.query, req.user, prisma);
  res.json({ success: true, data: result.items, meta: result.pagination });
});

export const postPersonalCare = asyncHandler(async (req, res) => {
  const record = await careService.createPersonalCare(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { record } });
});

export const getActivitiesList = asyncHandler(async (req, res) => {
  const result = await careService.listActivities(req.query, req.user, prisma);
  res.json({ success: true, data: result.items, meta: result.pagination });
});

export const postActivity = asyncHandler(async (req, res) => {
  const record = await careService.createActivity(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { record } });
});

export const patchActivityVisibility = asyncHandler(async (req, res) => {
  const record = await careService.updateActivityVisibility(req.params.id, req.body.visibility, req.user, prisma);
  res.json({ success: true, data: { record } });
});

export const getAppointmentsList = asyncHandler(async (req, res) => {
  const result = await careService.listAppointments(req.query, req.user, prisma);
  res.json({ success: true, data: result.items, meta: result.pagination });
});

export const postAppointment = asyncHandler(async (req, res) => {
  const record = await careService.createAppointment(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { record } });
});

export const patchAppointment = asyncHandler(async (req, res) => {
  const record = await careService.updateAppointment(req.params.id, req.body, req.user, prisma);
  res.json({ success: true, data: { record } });
});

export const getIncidentsList = asyncHandler(async (req, res) => {
  const result = await careService.listIncidents(req.query, req.user, prisma);
  res.json({ success: true, data: result.items, meta: result.pagination });
});

export const postIncident = asyncHandler(async (req, res) => {
  const record = await careService.createIncident(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { record } });
});

export const patchIncident = asyncHandler(async (req, res) => {
  const record = await careService.updateIncident(req.params.id, req.body, req.user, prisma);
  res.json({ success: true, data: { record } });
});

export const postIncidentDebrief = asyncHandler(async (req, res) => {
  const record = await careService.completeIncidentDebrief(req.params.id, req.body, req.user, prisma);
  res.json({ success: true, data: { record } });
});

export const postIncidentSignOff = asyncHandler(async (req, res) => {
  const record = await careService.signOffIncident(req.params.id, req.body, req.user, prisma);
  res.json({ success: true, data: { record } });
});

export const getHandoversList = asyncHandler(async (req, res) => {
  const result = await careService.listHandovers(req.query, req.user, prisma);
  res.json({ success: true, data: result.items, meta: result.pagination });
});

export const postHandover = asyncHandler(async (req, res) => {
  const record = await careService.createHandover(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { record } });
});

export const getBehavioursList = asyncHandler(async (req, res) => {
  const result = await careService.listBehaviours(req.query, req.user, prisma);
  res.json({ success: true, data: result.items, meta: result.pagination });
});

export const postBehaviour = asyncHandler(async (req, res) => {
  const record = await careService.createBehaviour(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { record } });
});

export const getOneToOneList = asyncHandler(async (req, res) => {
  const result = await careService.listOneToOne(req.query, req.user, prisma);
  res.json({ success: true, data: result.items, meta: result.pagination });
});

export const postOneToOne = asyncHandler(async (req, res) => {
  const record = await careService.createOneToOne(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { record } });
});

export const getDailyChecksList = asyncHandler(async (req, res) => {
  const result = await careService.listDailyChecks(req.query, req.user, prisma);
  res.json({ success: true, data: result.items, meta: result.pagination });
});

export const postDailyCheck = asyncHandler(async (req, res) => {
  const record = await careService.createDailyCheck(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { record } });
});

export const patchDailyCheck = asyncHandler(async (req, res) => {
  const record = await careService.updateDailyCheck(req.params.id, req.body, req.user, prisma);
  res.json({ success: true, data: { record } });
});
