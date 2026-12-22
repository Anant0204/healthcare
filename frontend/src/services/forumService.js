import { apiDelete, apiGet, apiPost } from './apiClient';

export async function fetchForumTopics({ page = 1, limit = 20 } = {}) {
  const res = await apiGet(`/forum/topics?page=${page}&limit=${limit}`);
  return res.data;
}

export async function createForumTopic(payload) {
  const res = await apiPost('/forum/topics', payload);
  return res.data.topic;
}

export async function fetchForumMessages(topicId, { before } = {}) {
  const query = before ? `?before=${before}` : '';
  const res = await apiGet(`/forum/topics/${topicId}/messages${query}`);
  return res.data;
}

export async function sendForumMessage(topicId, body) {
  const res = await apiPost(`/forum/topics/${topicId}/messages`, { body });
  return res.data.message;
}

export async function deleteForumMessage(id) {
  const res = await apiDelete(`/forum/messages/${id}`);
  return res.data;
}

export async function fetchForumDepartments() {
  const res = await apiGet('/forum/departments');
  return res.data.departments || [];
}

export async function deleteForumTopic(id) {
  const res = await apiDelete(`/forum/topics/${id}`);
  return res.data;
}
