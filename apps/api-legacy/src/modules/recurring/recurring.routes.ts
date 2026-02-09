import { Router } from 'express';
import { recurringController } from './recurring.controller.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

/**
 * @swagger
 * /api/v1/recurring:
 *   get:
 *     tags: [Recurring]
 *     summary: Get all recurring rules
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *     responses:
 *       200:
 *         description: List of recurring rules
 */
router.get('/', recurringController.getAll);

/**
 * @swagger
 * /api/v1/recurring/scheduler/status:
 *   get:
 *     tags: [Recurring]
 *     summary: Get scheduler status for automated recurring transactions
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Scheduler status
 */
router.get('/scheduler/status', recurringController.getSchedulerStatus);

/**
 * @swagger
 * /api/v1/recurring/scheduler/trigger:
 *   post:
 *     tags: [Recurring]
 *     summary: Manually trigger processing of due recurring rules
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Trigger result
 */
router.post('/scheduler/trigger', recurringController.triggerScheduler);

/**
 * @swagger
 * /api/v1/recurring/run-due:
 *   post:
 *     tags: [Recurring]
 *     summary: Generate transactions for due recurring rules
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Generated transactions info
 */
router.post('/run-due', recurringController.runDue);

/**
 * @swagger
 * /api/v1/recurring/{id}:
 *   get:
 *     tags: [Recurring]
 *     summary: Get recurring rule by ID
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Recurring rule details
 *       404:
 *         description: Rule not found
 */
router.get('/:id', recurringController.getById);

/**
 * @swagger
 * /api/v1/recurring:
 *   post:
 *     tags: [Recurring]
 *     summary: Create a new recurring rule
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - type
 *               - amount
 *               - categoryId
 *               - frequency
 *               - startDate
 *             properties:
 *               name:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [expense, income]
 *               amount:
 *                 type: number
 *               categoryId:
 *                 type: string
 *                 format: uuid
 *               frequency:
 *                 type: string
 *                 enum: [daily, weekly, monthly, quarterly, yearly]
 *               interval:
 *                 type: integer
 *                 default: 1
 *               dayOfMonth:
 *                 type: integer
 *               dayOfWeek:
 *                 type: integer
 *               startDate:
 *                 type: string
 *                 format: date-time
 *               endDate:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       201:
 *         description: Recurring rule created
 */
router.post('/', recurringController.create);

/**
 * @swagger
 * /api/v1/recurring/{id}:
 *   patch:
 *     tags: [Recurring]
 *     summary: Update recurring rule
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Rule updated
 */
router.patch('/:id', recurringController.update);

/**
 * @swagger
 * /api/v1/recurring/{id}:
 *   delete:
 *     tags: [Recurring]
 *     summary: Delete recurring rule
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       204:
 *         description: Rule deleted
 */
router.delete('/:id', recurringController.delete);

/**
 * @swagger
 * /api/v1/recurring/{id}/pause:
 *   post:
 *     tags: [Recurring]
 *     summary: Pause recurring rule
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Rule paused
 */
router.post('/:id/pause', recurringController.pause);

/**
 * @swagger
 * /api/v1/recurring/{id}/resume:
 *   post:
 *     tags: [Recurring]
 *     summary: Resume recurring rule
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Rule resumed
 */
router.post('/:id/resume', recurringController.resume);

export { router as recurringRoutes };
