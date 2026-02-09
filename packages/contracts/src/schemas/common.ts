import { z } from 'zod';

// ---------------------------------------------------------------------------
// Error envelope
// ---------------------------------------------------------------------------

export const ErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.record(z.unknown())).optional(),
    requestId: z.string().optional(),
    timestamp: z.string().datetime(),
  }),
});

// ---------------------------------------------------------------------------
// Success envelope
// ---------------------------------------------------------------------------

export const SuccessResponseSchema = z.object({
  message: z.string(),
});

// ---------------------------------------------------------------------------
// ID param
// ---------------------------------------------------------------------------

export const IdParamSchema = z.object({
  id: z.string().uuid(),
});

// ---------------------------------------------------------------------------
// Type exports
// ---------------------------------------------------------------------------

export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
export type SuccessResponse = z.infer<typeof SuccessResponseSchema>;
export type IdParam = z.infer<typeof IdParamSchema>;
