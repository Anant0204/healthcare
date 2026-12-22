import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchMedications({
  page = 1,
  limit = 10,
  serviceUserId = '',
  status = '',
  search = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  if (status) params.set('status', status);
  if (search.trim()) params.set('search', search.trim());

  const res = await apiGet(`/medications?${params.toString()}`);
  return res.data;
}

export async function fetchMedicationById(id) {
  const res = await apiGet(`/medications/${id}`);
  return res.data.medication;
}

export async function createMedication(payload) {
  const res = await apiPost('/medications', payload);
  return res.data.medication;
}

export async function updateMedicationStatus(id, status) {
  const res = await apiPatch(`/medications/${id}/status`, { status });
  return res.data.medication;
}

export async function recordMedicationAdministration(medicationId, payload) {
  const res = await apiPost(`/medications/${medicationId}/administrations`, payload);
  return res.data.administration;
}

export async function fetchMedicationAdministrations({
  serviceUserId = '',
  from = '',
  to = '',
  limit = 200,
  page = 1,
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const res = await apiGet(`/medications/administrations?${params.toString()}`);
  return res.data;
}

export async function addAdministrationCorrection(adminId, payload) {
  const res = await apiPost(`/medications/administrations/${adminId}/corrections`, payload);
  return res.data.administration;
}

export async function fetchMedicationStockCounts(medicationId) {
  const res = await apiGet(`/medications/${medicationId}/stock-counts`);
  return res.data.items;
}

export async function createMedicationStockCount(medicationId, payload) {
  const res = await apiPost(`/medications/${medicationId}/stock-counts`, payload);
  return res.data.stockCount;
}

export async function fetchMedicationReviews(medicationId) {
  const res = await apiGet(`/medications/${medicationId}/reviews`);
  return res.data.items;
}

export async function createMedicationReview(medicationId, payload) {
  const res = await apiPost(`/medications/${medicationId}/reviews`, payload);
  return res.data.review;
}

export async function deleteMedication(id) {
  const res = await apiDelete(`/medications/${id}`);
  return res.data;
}
