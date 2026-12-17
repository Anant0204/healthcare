import { apiGet, apiPost } from './apiClient';

export async function fetchDailyCareNotes({
  page = 1,
  limit = 10,
  serviceUserId = '',
  category = '',
  concernsOnly = false,
  search = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  if (category) params.set('category', category);
  if (concernsOnly) params.set('concernsOnly', 'true');
  if (search.trim()) params.set('search', search.trim());

  const res = await apiGet(`/daily-care-notes?${params.toString()}`);
  return res.data;
}

export async function fetchDailyCareNoteById(id) {
  const res = await apiGet(`/daily-care-notes/${id}`);
  return res.data.note;
}

export async function createDailyCareNote(payload) {
  const res = await apiPost('/daily-care-notes', payload);
  return res.data.note;
}

export async function addDailyCareNoteAmendment(id, payload) {
  const res = await apiPost(`/daily-care-notes/${id}/amendments`, payload);
  return res.data.note;
}

export async function fetchOtherCareRecords({ serviceUserId = '', date = '' } = {}) {
  const params = new URLSearchParams();
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  if (date) params.set('date', date);
  const qs = params.toString();
  const res = await apiGet(`/care/other-records${qs ? `?${qs}` : ''}`);
  return res.data;
}

