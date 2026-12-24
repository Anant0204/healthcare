// Category pages that have their own sidebar link (see utils/navigation.js).
const CATEGORY_PAGES = {
  Complaints: { path: '/compliance/complaints', noun: 'Complaint' },
  Compliments: { path: '/compliance/compliments', noun: 'Compliment' },
  'Meeting Minutes': { path: '/compliance/meeting-minutes', noun: 'Meeting Minutes' },
  'Organisational Framework': { path: '/compliance/framework', noun: 'Framework Record' },
};

// Meeting Minutes are kept separately for staff and service user meetings.
export const MEETING_GROUPS = [
  { value: 'STAFF', label: 'Staff' },
  { value: 'SERVICE_USER', label: 'Service Users' },
];

/** List page for a record's category; falls back to the main Compliance page. */
export function listPathForCategory(category) {
  return CATEGORY_PAGES[category]?.path || '/compliance';
}

/** Singular name used in titles and messages, e.g. "Complaint". */
export function nounForCategory(category) {
  return CATEGORY_PAGES[category]?.noun || 'Compliance Record';
}
