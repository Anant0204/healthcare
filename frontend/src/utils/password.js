export const PASSWORD_HINT = 'At least 12 characters with uppercase, lowercase, and a number.';

/** Mirrors passwordSchema in backend/src/validators/common.js. */
export function isStrongPassword(value) {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{12,}$/.test(value);
}
