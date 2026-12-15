export const PASSWORD_HINT = 'At least 6 characters with uppercase, lowercase, and a number.';

/** Mirrors passwordSchema in backend/src/validators/common.js. */
export function isStrongPassword(value) {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{6,}$/.test(value);
}
