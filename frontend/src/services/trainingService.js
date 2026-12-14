import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchTrainingCourses({ isActive = '', isMandatory = '', search = '' } = {}) {
  const params = new URLSearchParams();
  if (isActive !== '') params.set('isActive', String(isActive));
  if (isMandatory !== '') params.set('isMandatory', String(isMandatory));
  if (search.trim()) params.set('search', search.trim());

  const query = params.toString();
  const res = await apiGet(`/training/courses${query ? `?${query}` : ''}`);
  return res.data.courses;
}

export async function createTrainingCourse(payload) {
  const res = await apiPost('/training/courses', payload);
  return res.data.course;
}

export async function updateTrainingCourse(id, payload) {
  const res = await apiPatch(`/training/courses/${id}`, payload);
  return res.data.course;
}

export async function fetchTrainingRecords({
  page = 1,
  limit = 10,
  staffId = '',
  courseId = '',
  status = '',
  expiringWithinDays = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (staffId) params.set('staffId', staffId);
  if (courseId) params.set('courseId', courseId);
  if (status) params.set('status', status);
  if (expiringWithinDays) params.set('expiringWithinDays', String(expiringWithinDays));

  const res = await apiGet(`/training/records?${params.toString()}`);
  return res.data;
}

export async function createTrainingRecord(payload) {
  const res = await apiPost('/training/records', payload);
  return res.data.record;
}

export async function updateTrainingRecord(id, payload) {
  const res = await apiPatch(`/training/records/${id}`, payload);
  return res.data.record;
}

export async function deleteTrainingCourse(id) {
  const res = await apiDelete(`/training/courses/${id}`);
  return res.data;
}

export async function deleteTrainingRecord(id) {
  const res = await apiDelete(`/training/records/${id}`);
  return res.data;
}

