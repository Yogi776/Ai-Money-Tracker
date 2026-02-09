import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';

/**
 * Validation schemas for request parts
 */
interface ValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

/**
 * Middleware factory for request validation using Zod schemas.
 * Validates request body, query, and/or params against provided schemas.
 * 
 * @example
 * // In route file:
 * router.post('/users', 
 *   validateRequest({ body: createUserSchema }), 
 *   controller.create
 * );
 * 
 * @example
 * // With multiple schemas:
 * router.get('/users/:id', 
 *   validateRequest({ 
 *     params: userIdSchema,
 *     query: paginationSchema 
 *   }), 
 *   controller.get
 * );
 */
export const validateRequest = (schemas: ValidationSchemas) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      // Validate and transform body
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      
      // Validate and transform query parameters
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      
      // Validate and transform URL parameters
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      
      next();
    } catch (error) {
      // Let the error handler middleware handle Zod validation errors
      // It already has special handling for ZodError
      next(error);
    }
  };
};

export default validateRequest;
