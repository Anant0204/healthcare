import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchVacancies({ page = 1, limit = 10, status = '', search = '' } = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (status) params.set('status', status);
  if (search.trim()) params.set('search', search.trim());

  const res = await apiGet(`/recruitment/vacancies?${params.toString()}`);
  return res.data;
}

export async function fetchVacancyById(id) {
  const res = await apiGet(`/recruitment/vacancies/${id}`);
  return res.data.vacancy;
}

export async function createVacancy(payload) {
  const res = await apiPost('/recruitment/vacancies', payload);
  return res.data.vacancy;
}

export async function updateVacancy(id, payload) {
  const res = await apiPatch(`/recruitment/vacancies/${id}`, payload);
  return res.data.vacancy;
}

export async function registerApplicant(vacancyId, payload) {
  const res = await apiPost(`/recruitment/vacancies/${vacancyId}/applicants`, payload);
  return res.data.applicant;
}

export async function updateApplicantStage(applicantId, payload) {
  const res = await apiPatch(`/recruitment/applicants/${applicantId}/stage`, payload);
  return res.data.applicant;
}

export async function hireApplicant(applicantId, payload) {
  const res = await apiPost(`/recruitment/applicants/${applicantId}/hire`, payload);
  return res.data;
}

export async function deleteVacancy(id) {
  const res = await apiDelete(`/recruitment/vacancies/${id}`);
  return res.data;
}

export async function deleteApplicant(applicantId) {
  const res = await apiDelete(`/recruitment/applicants/${applicantId}`);
  return res.data;
}

