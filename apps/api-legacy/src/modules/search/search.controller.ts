import { Request, Response } from 'express';
import { z } from 'zod';
import { searchService } from './search.service.js';
import { searchQuerySchema, createSavedSearchSchema } from './search.schema.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { AppError } from '../../utils/errors.js';

const suggestionsQuerySchema = z.object({
  q: z.string().min(1).max(100),
});

export class SearchController {
  // GET /api/v1/search
  search = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const query = searchQuerySchema.parse(req.query);
    const result = await searchService.search(req.user.userId, query);

    res.json(result);
  });

  // GET /api/v1/search/suggestions
  getSuggestions = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const { q } = suggestionsQuerySchema.parse(req.query);
    const suggestions = await searchService.getSuggestions(req.user.userId, q);

    res.json(suggestions);
  });

  // GET /api/v1/search/saved
  getSavedSearches = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const savedSearches = await searchService.getSavedSearches(req.user.userId);

    res.json({ savedSearches });
  });

  // POST /api/v1/search/saved
  createSavedSearch = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const data = createSavedSearchSchema.parse(req.body);
    const savedSearch = await searchService.createSavedSearch(req.user.userId, data);

    res.status(201).json({ savedSearch });
  });

  // DELETE /api/v1/search/saved/:id
  deleteSavedSearch = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw AppError.unauthorized();

    const id = req.params.id as string;
    await searchService.deleteSavedSearch(req.user.userId, id);

    res.json({ message: 'Saved search deleted' });
  });
}

export const searchController = new SearchController();
