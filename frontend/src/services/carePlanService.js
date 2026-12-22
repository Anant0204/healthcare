import { apiDelete, apiGet, apiPatch, apiPost } from "./apiClient";

export async function fetchCarePlans({
  page = 1,
  limit = 10,
  serviceUserId = "",
  status = "",
  reviewDueOnly = false,
  search = "",
} = {}) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("limit", String(limit));
  if (serviceUserId) params.set("serviceUserId", serviceUserId);
  if (status) params.set("status", status);
  if (reviewDueOnly) params.set("reviewDueOnly", "true");
  if (search.trim()) params.set("search", search.trim());

  const res = await apiGet(`/care-plans?${params.toString()}`);
  return res.data;
}

export async function fetchCarePlanOwners() {
  const res = await apiGet("/care-plans/owners");
  return res.data.owners;
}

export async function fetchCarePlanById(id) {
  const res = await apiGet(`/care-plans/${id}`);
  return res.data.carePlan;
}

export async function createCarePlan(payload) {
  const res = await apiPost("/care-plans", payload);
  return res.data.carePlan;
}

export async function updateCarePlan(id, payload) {
  const res = await apiPatch(`/care-plans/${id}`, payload);
  return res.data.carePlan;
}

export async function addCarePlanReview(id, payload) {
  const res = await apiPost(`/care-plans/${id}/reviews`, payload);
  return res.data.carePlan;
}

export async function updateCarePlanStatus(id, status) {
  const res = await apiPatch(`/care-plans/${id}/status`, { status });
  return res.data.carePlan;
}

export async function deleteCarePlan(id) {
  const res = await apiDelete(`/care-plans/${id}`);
  return res.data;
}
