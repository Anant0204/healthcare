import { apiGet, apiPatch, apiPost } from './apiClient';

function qs(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export async function fetchAuthorisedServiceUsers() {
  const res = await apiGet('/care/service-users');
  return res.data.items;
}

export async function fetchServiceUserContext(serviceUserId) {
  const res = await apiGet(`/care/service-users/${serviceUserId}/context`);
  return res.data;
}

export const fetchFoodNutrition = (params) => apiGet(`/care/food-nutrition${qs(params)}`);
export const createFoodNutrition = (body) => apiPost('/care/food-nutrition', body);

export const fetchClinicalObservations = (params) => apiGet(`/care/clinical-observations${qs(params)}`);
export const createClinicalObservation = (body) => apiPost('/care/clinical-observations', body);

export const fetchPersonalCare = (params) => apiGet(`/care/personal-care${qs(params)}`);
export const createPersonalCare = (body) => apiPost('/care/personal-care', body);

export const fetchActivities = (params) => apiGet(`/care/activities${qs(params)}`);
export const createActivity = (body) => apiPost('/care/activities', body);
export const updateActivityVisibility = (id, visibility) =>
  apiPatch(`/care/activities/${id}/visibility`, { visibility });

export const fetchAppointments = (params) => apiGet(`/care/appointments${qs(params)}`);
export const createAppointment = (body) => apiPost('/care/appointments', body);
export const updateAppointment = (id, body) => apiPatch(`/care/appointments/${id}`, body);

export const fetchIncidents = (params) => apiGet(`/care/incidents${qs(params)}`);
export const createIncident = (body) => apiPost('/care/incidents', body);
export const updateIncident = (id, body) => apiPatch(`/care/incidents/${id}`, body);
export const completeIncidentDebrief = (id, body) => apiPost(`/care/incidents/${id}/debrief`, body);
export const signOffIncident = (id, body) => apiPost(`/care/incidents/${id}/sign-off`, body);

export const fetchHandovers = (params) => apiGet(`/care/handovers${qs(params)}`);
export const createHandover = (body) => apiPost('/care/handovers', body);

export const fetchBehaviours = (params) => apiGet(`/care/behaviours${qs(params)}`);
export const createBehaviour = (body) => apiPost('/care/behaviours', body);

export const fetchOneToOne = (params) => apiGet(`/care/one-to-one${qs(params)}`);
export const createOneToOne = (body) => apiPost('/care/one-to-one', body);

export const fetchDailyChecks = (params) => apiGet(`/care/daily-checks${qs(params)}`);
export const createDailyCheck = (body) => apiPost('/care/daily-checks', body);
export const updateDailyCheck = (id, body) => apiPatch(`/care/daily-checks/${id}`, body);
