import { z } from 'zod';
import { optionalNullableDate, optionalNullableString } from './common.js';

export const serviceUserIdParamSchema = z.object({
  serviceUserId: z.string().uuid('Invalid service user ID.'),
});

export const recordIdParamSchema = z.object({
  id: z.string().uuid('Invalid record ID.'),
});

const optionalIsoDateTime = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid date/time value.')
  .transform((v) => (v ? new Date(v) : undefined));

export const listCareRecordsQuerySchema = z.object({
  serviceUserId: z.string().uuid().optional(),
  category: z.string().trim().max(80).optional(),
  categories: z.string().trim().max(250).optional(),
  recordType: z.string().trim().max(80).optional(),
  log: z.enum(['FOOD', 'FLUID', 'WEIGHT']).optional(),
  supportType: z.string().trim().max(80).optional(),
  status: z.string().trim().max(60).optional(),
  debriefPending: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  direction: z.enum(['INCOMING', 'OUTGOING']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const otherCareRecordsQuerySchema = z.object({
  serviceUserId: z.string().uuid().optional(),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.')
    .optional(),
});

export const createFoodNutritionSchema = z.object({
  serviceUserId: z.string().uuid('Service user is required.'),
  carePlanId: z.string().uuid().optional().nullable(),
  riskAssessmentId: z.string().uuid().optional().nullable(),
  recordType: z.enum([
    'FOOD_FLUID_CHART',
    'NUTRITION_MONITORING',
    'DIETARY_REQUIREMENT',
    'MEAL_RECORD',
    'WEIGHT_MONITORING',
  ]),
  recordedAt: optionalIsoDateTime,
  mealType: optionalNullableString(40),
  foodItems: optionalNullableString(500),
  intakeAmount: optionalNullableString(40),
  fluidMl: z.coerce.number().int().min(0, 'Fluid intake must be at least 0 ml.').max(10000, 'Fluid intake must be 10000 ml or less.').optional().nullable(),
  weightKg: z.coerce.number().min(10, 'Weight must be at least 10 kg.').max(400, 'Weight must be 400 kg or less.').optional().nullable(),
  bmi: z.coerce.number().min(5, 'BMI must be at least 5.').max(100, 'BMI must be 100 or less.').optional().nullable(),
  dietaryNotes: optionalNullableString(1000),
  concernFlag: z.boolean().default(false),
  notes: optionalNullableString(2000),
});

export const createClinicalObservationSchema = z.object({
  serviceUserId: z.string().uuid('Service user is required.'),
  category: z.enum([
    'HEALTH_OBSERVATION',
    'PHYSICAL_HEALTH',
    'MENTAL_HEALTH',
    'PRESENTATION_CHANGE',
    'CLINICAL_COMMS',
    'WELLBEING_MONITORING',
  ]),
  recordedAt: optionalIsoDateTime,
  title: z.string().trim().min(2, 'Title must be at least 2 characters.').max(150, 'Title must be 150 characters or less.'),
  temperatureC: z.coerce.number().min(30, 'Temperature must be at least 30°C.').max(45, 'Temperature must be 45°C or less.').optional().nullable(),
  pulseBpm: z.coerce.number().int().min(20, 'Pulse must be at least 20 bpm.').max(250, 'Pulse must be 250 bpm or less.').optional().nullable(),
  bloodPressure: optionalNullableString(30),
  respiratoryRate: z.coerce.number().int().min(4, 'Respiratory rate must be at least 4.').max(80, 'Respiratory rate must be 80 or less.').optional().nullable(),
  oxygenSatPct: z.coerce.number().int().min(40, 'Oxygen saturation must be at least 40%.').max(100, 'Oxygen saturation must be 100% or less.').optional().nullable(),
  bloodGlucose: z.coerce.number().min(0.5, 'Blood glucose must be at least 0.5.').max(45, 'Blood glucose must be 45 or less.').optional().nullable(),
  moodScore: z.coerce.number().int().min(1, 'Mood score must be at least 1.').max(10, 'Mood score must be 10 or less.').optional().nullable(),
  observationNotes: z.string().trim().min(3, 'Observation notes must be at least 3 characters.').max(4000, 'Observation notes must be 4000 characters or less.'),
  followUpRequired: z.boolean().default(false),
  followUpNotes: optionalNullableString(1000),
});

export const createPersonalCareSchema = z.object({
  serviceUserId: z.string().uuid('Service user is required.'),
  supportType: z.enum([
    'PERSONAL_CARE',
    'HYGIENE_SUPPORT',
    'DAILY_LIVING_ACTIVITY',
    'INDEPENDENCE_MONITORING',
  ]),
  recordedAt: optionalIsoDateTime,
  assistanceLevel: z.enum(['INDEPENDENT', 'PROMPTED', 'ASSISTED', 'FULL_SUPPORT']),
  dignityChecked: z.boolean().default(true),
  independenceNotes: optionalNullableString(1000),
  notes: z.string().trim().min(3, 'Care notes must be at least 3 characters.').max(2000, 'Care notes must be 2000 characters or less.'),
});

export const createActivitySchema = z.object({
  serviceUserId: z.string().uuid('Service user is required.'),
  title: z.string().trim().min(2, 'Activity title must be at least 2 characters.').max(150, 'Activity title must be 150 characters or less.'),
  category: z.string().trim().min(2, 'Category must be at least 2 characters.').max(80, 'Category must be 80 characters or less.'),
  description: optionalNullableString(2000),
  engagementLevel: z.enum(['HIGH', 'MODERATE', 'LOW', 'DECLINED']).optional().nullable(),
  occurredAt: optionalIsoDateTime,
  visibility: z.enum(['STAFF_ONLY', 'AUTHORISED_FAMILY']).default('STAFF_ONLY'),
});

export const updateActivityVisibilitySchema = z.object({
  visibility: z.enum(['STAFF_ONLY', 'AUTHORISED_FAMILY']),
});

export const createAppointmentSchema = z.object({
  serviceUserId: z.string().uuid('Service user is required.'),
  title: z.string().trim().min(2, 'Appointment title must be at least 2 characters.').max(150, 'Appointment title must be 150 characters or less.'),
  appointmentType: z.string().trim().min(2, 'Appointment type must be at least 2 characters.').max(80, 'Appointment type must be 80 characters or less.'),
  clinicianOrOrg: optionalNullableString(150),
  location: optionalNullableString(200),
  startsAt: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid start date/time is required.').transform((v) => new Date(v)),
  endsAt: optionalIsoDateTime,
  outcomeNotes: optionalNullableString(2000),
  shareWithFamily: z.boolean().default(false),
  familyVisibleNote: optionalNullableString(1000),
  internalNote: optionalNullableString(2000),
});

export const updateAppointmentSchema = z.object({
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED']).optional(),
  outcomeNotes: optionalNullableString(2000),
  cancellationReason: optionalNullableString(500),
  shareWithFamily: z.boolean().optional(),
  familyVisibleNote: optionalNullableString(1000),
});

export const INCIDENT_TYPES = [
  'PHYSICAL',
  'VERBAL',
  'MISSING_PERSON',
  'DISCLOSURE',
  'SELF_HARM',
  'SUBSTANCE_MISUSE',
  'PROPERTY_DAMAGE',
  'INFORMATION_ONLY',
  'OTHER',
];

export const createIncidentSchema = z.object({
  serviceUserId: z.string().uuid('Service user is required.'),
  category: z.enum([
    'INCIDENT',
    'ACCIDENT',
    'SAFEGUARDING_CONCERN',
    'SELF_HARM_CONCERN',
    'NEAR_MISS',
  ]),
  incidentTypes: z
    .array(z.enum(INCIDENT_TYPES))
    .min(1, 'Select at least one type of incident.'),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  occurredAt: optionalIsoDateTime,
  location: optionalNullableString(150),
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(150, 'Title must be 150 characters or less.'),
  description: z.string().trim().min(5, 'Description must be at least 5 characters.').max(4000, 'Description must be 4000 characters or less.'),
  immediateAction: optionalNullableString(2000),
  followUpActions: optionalNullableString(2000),
  safeguardingReferralRef: optionalNullableString(100),
});

export const updateIncidentSchema = z.object({
  status: z.enum(['OPEN', 'UNDER_REVIEW', 'FOLLOW_UP_REQUIRED', 'CLOSED']).optional(),
  followUpActions: optionalNullableString(2000),
  safeguardingReferralRef: optionalNullableString(100),
});

export const debriefIncidentSchema = z.object({
  debriefNotes: z
    .string()
    .trim()
    .min(5, 'Debrief notes must be at least 5 characters.')
    .max(4000, 'Debrief notes must be 4000 characters or less.'),
  debriefLearning: z
    .string()
    .trim()
    .min(5, 'Learning reflection must be at least 5 characters.')
    .max(4000, 'Learning reflection must be 4000 characters or less.'),
});

export const signOffIncidentSchema = z.object({
  managementFeedback: z
    .string()
    .trim()
    .min(10, 'Management feedback must be at least 10 characters.')
    .max(4000, 'Management feedback must be 4000 characters or less.'),
});

export const createHandoverSchema = z.object({
  serviceUserId: z.string().uuid().optional().nullable(),
  direction: z.enum(['INCOMING', 'OUTGOING']),
  shiftDate: optionalNullableDate('Shift date'),
  shiftType: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT']),
  summary: z.string().trim().min(5, 'Handover summary must be at least 5 characters.').max(4000, 'Handover summary must be 4000 characters or less.'),
  importantUpdates: optionalNullableString(2000),
  outstandingTasks: optionalNullableString(2000),
  risksAndConcerns: optionalNullableString(2000),
});

export const createBehaviourSchema = z.object({
  serviceUserId: z.string().uuid('Service user is required.'),
  occurredAt: optionalIsoDateTime,
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('LOW'),
  antecedent: z.string().trim().min(3, 'Antecedent must be at least 3 characters.').max(2000, 'Antecedent must be 2000 characters or less.'),
  behaviour: z.string().trim().min(3, 'Behaviour description must be at least 3 characters.').max(2000, 'Behaviour description must be 2000 characters or less.'),
  consequence: z.string().trim().min(3, 'Consequence must be at least 3 characters.').max(2000, 'Consequence must be 2000 characters or less.'),
  deEscalationUsed: optionalNullableString(1000),
  followUpNotes: optionalNullableString(1000),
});

export const createOneToOneSchema = z.object({
  serviceUserId: z.string().uuid('Service user is required.'),
  sessionDate: optionalIsoDateTime,
  durationMinutes: z.coerce.number().int().min(1, 'Duration must be at least 1 minute.').max(720, 'Duration must be 720 minutes or less.'),
  supportFocus: z.string().trim().min(3, 'Support focus must be at least 3 characters.').max(200, 'Support focus must be 200 characters or less.'),
  sessionSummary: z.string().trim().min(5, 'Session summary must be at least 5 characters.').max(4000, 'Session summary must be 4000 characters or less.'),
  progressNotes: optionalNullableString(2000),
  goalsLinked: optionalNullableString(500),
});

export const createDailyTaskSchema = z.object({
  serviceUserId: z.string().uuid('Service user is required.'),
  taskDate: optionalNullableDate('Task date'),
  shiftType: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT']).default('MORNING'),
  category: z.string().trim().min(2, 'Category must be at least 2 characters.').max(80, 'Category must be 80 characters or less.'),
  title: z.string().trim().min(2, 'Task title must be at least 2 characters.').max(150, 'Task title must be 150 characters or less.'),
  notes: optionalNullableString(1000),
});

export const updateDailyTaskSchema = z.object({
  status: z.enum(['PENDING', 'COMPLETED', 'SKIPPED', 'OVERDUE']),
  notes: optionalNullableString(1000),
});
