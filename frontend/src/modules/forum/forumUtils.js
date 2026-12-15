export function formatName(person) {
  return person ? `${person.firstName} ${person.lastName}` : 'Unknown';
}

export function formatRole(person) {
  return (person?.role?.name || '').replace(/_/g, ' ');
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelative(value, now = Date.now()) {
  const minutes = Math.floor((now - new Date(value).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return formatDateTime(value);
}

const byTime = (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);

/** Merges messages into a list without duplicates, oldest first. */
export function mergeMessages(current, incoming) {
  const byId = new Map(current.map((m) => [m.id, m]));
  incoming.forEach((m) => byId.set(m.id, m));
  return [...byId.values()].sort(byTime);
}

/** Applies a live topic update to the first page of topics, most recently active first. */
export function applyTopicUpdate(topics, { topicId, topic }, limit) {
  const others = topics.filter((t) => t.id !== topicId);
  if (!topic) return others;
  return [...others, topic]
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt))
    .slice(0, limit);
}
