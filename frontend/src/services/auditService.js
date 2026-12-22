import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchAudits({
  page = 1,
  limit = 10,
  status = '',
  auditorId = '',
  serviceUserId = '',
  search = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (status) params.set('status', status);
  if (auditorId) params.set('auditorId', auditorId);
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  if (search.trim()) params.set('search', search.trim());

  const res = await apiGet(`/audits?${params.toString()}`);
  return res.data;
}

export async function fetchAuditById(id) {
  const res = await apiGet(`/audits/${id}`);
  return res.data.audit;
}

export async function createAudit(payload) {
  const res = await apiPost('/audits', payload);
  return res.data.audit;
}

export async function updateAudit(id, payload) {
  const res = await apiPatch(`/audits/${id}`, payload);
  return res.data.audit;
}

export async function addAuditFinding(auditId, payload) {
  const res = await apiPost(`/audits/${auditId}/findings`, payload);
  return res.data.finding;
}

export async function updateAuditFinding(auditId, findingId, payload) {
  const res = await apiPatch(`/audits/${auditId}/findings/${findingId}`, payload);
  return res.data.finding;
}

export async function fetchAuditTemplates() {
  const res = await apiGet('/audits/templates');
  return res.data.items;
}

export async function fetchAuditTemplateById(templateId) {
  const res = await apiGet(`/audits/templates/${templateId}`);
  return res.data.template;
}

export async function createAuditTemplate(payload) {
  const res = await apiPost('/audits/templates', payload);
  return res.data.template;
}

export async function updateAuditTemplate(templateId, payload) {
  const res = await apiPatch(`/audits/templates/${templateId}`, payload);
  return res.data.template;
}

export async function fetchAuditSchedule() {
  const res = await apiGet('/audits/schedule');
  return res.data.items;
}

export async function addCustomAuditQuestion(auditId, payload) {
  const res = await apiPost(`/audits/${auditId}/questions`, payload);
  return res.data.answer;
}

export async function answerAuditQuestion(auditId, answerId, payload) {
  const res = await apiPatch(`/audits/${auditId}/answers/${answerId}`, payload);
  return res.data;
}

export async function completeAudit(auditId) {
  const res = await apiPost(`/audits/${auditId}/complete`, {});
  return res.data;
}

export async function signOffAudit(auditId, payload) {
  const res = await apiPost(`/audits/${auditId}/sign-off`, payload);
  return res.data.audit;
}

export async function fetchAuditActionPlans(auditId) {
  const res = await apiGet(`/audits/${auditId}/action-plans`);
  return res.data.items;
}

export async function deleteAudit(id) {
  const res = await apiDelete(`/audits/${id}`);
  return res.data;
}
