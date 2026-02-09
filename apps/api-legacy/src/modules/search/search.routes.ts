import { Router } from 'express';
import { searchController } from './search.controller.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

router.use(authenticate);

/**
 * @swagger
 * /api/v1/search/suggestions:
 *   get:
 *     tags: [Search]
 *     summary: Get search suggestions
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Search suggestions
 */
router.get('/suggestions', searchController.getSuggestions);

/**
 * @swagger
 * /api/v1/search:
 *   get:
 *     tags: [Search]
 *     summary: Search transactions
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: query
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: mode
 *         schema:
 *           type: string
 *           enum: [keyword, semantic, hybrid]
 *           default: keyword
 *       - in: query
 *         name: minAmount
 *         schema:
 *           type: number
 *       - in: query
 *         name: maxAmount
 *         schema:
 *           type: number
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Search results
 */
router.get('/', searchController.search);

/**
 * @swagger
 * /api/v1/search/saved:
 *   get:
 *     tags: [Search]
 *     summary: Get saved searches
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: List of saved searches
 */
router.get('/saved', searchController.getSavedSearches);

/**
 * @swagger
 * /api/v1/search/saved:
 *   post:
 *     tags: [Search]
 *     summary: Create a saved search
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               query:
 *                 type: string
 *               filters:
 *                 type: object
 *     responses:
 *       201:
 *         description: Saved search created
 */
router.post('/saved', searchController.createSavedSearch);

/**
 * @swagger
 * /api/v1/search/saved/{id}:
 *   delete:
 *     tags: [Search]
 *     summary: Delete a saved search
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Saved search deleted
 */
router.delete('/saved/:id', searchController.deleteSavedSearch);

export { router as searchRoutes };
