/**
 * Maps backend Zod VALIDATION_ERROR details ([{ path, message }]) into a field -> message map.
 */
export function extractFieldErrors(err) {
  const fieldErrors = {};
  if (Array.isArray(err?.details)) {
    for (const issue of err.details) {
      const key = Array.isArray(issue.path) ? issue.path[0] : issue.path;
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
  }
  return fieldErrors;
}

