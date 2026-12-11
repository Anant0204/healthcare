import { AppError } from '../utils/AppError.js';

/**
 * Validates request parts (body, query, params) against Zod schemas.
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
export function validateRequest(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      next();
    } catch (error) {
      if (error?.name === 'ZodError') {
        next(error);
      } else {
        next(new AppError('Invalid request parameters', 400, 'VALIDATION_ERROR'));
      }
    }
  };
}

