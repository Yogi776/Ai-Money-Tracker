import { Router } from 'express';
import { assistantController } from './assistant.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { assistantRateLimiter } from '../../middleware/rateLimiter.js';

const router = Router();

router.use(authenticate);

/**
 * @swagger
 * /api/v1/assistant/models:
 *   get:
 *     tags: [Assistant]
 *     summary: Get available AI models
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: List of available models
 */
router.get('/models', assistantController.getModels);

/**
 * @swagger
 * /api/v1/assistant/conversations:
 *   post:
 *     tags: [Assistant]
 *     summary: Create a new conversation
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *     responses:
 *       201:
 *         description: Conversation created
 */
router.post('/conversations', assistantController.createConversation);

/**
 * @swagger
 * /api/v1/assistant/conversations:
 *   get:
 *     tags: [Assistant]
 *     summary: Get all conversations
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: List of conversations
 */
router.get('/conversations', assistantController.getConversations);

/**
 * @swagger
 * /api/v1/assistant/conversations/{id}/messages:
 *   get:
 *     tags: [Assistant]
 *     summary: Get messages in a conversation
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
 *         description: List of messages
 */
router.get('/conversations/:id/messages', assistantController.getMessages);

/**
 * @swagger
 * /api/v1/assistant/conversations/{id}/message:
 *   post:
 *     tags: [Assistant]
 *     summary: Send a message to the assistant
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - text
 *             properties:
 *               text:
 *                 type: string
 *               model:
 *                 type: string
 *                 enum: [gpt-4-turbo-preview, gpt-4o, gpt-4o-mini, gpt-3.5-turbo]
 *                 description: AI model to use (optional)
 *     responses:
 *       200:
 *         description: Assistant response
 */
router.post('/conversations/:id/message', assistantRateLimiter, assistantController.sendMessage);

/**
 * @swagger
 * /api/v1/assistant/conversations/all:
 *   delete:
 *     tags: [Assistant]
 *     summary: Delete all conversations
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: All conversations deleted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 deletedCount:
 *                   type: number
 */
router.delete('/conversations/all', assistantController.deleteAllConversations);

/**
 * @swagger
 * /api/v1/assistant/conversations/{id}:
 *   delete:
 *     tags: [Assistant]
 *     summary: Delete a conversation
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
 *         description: Conversation deleted
 */
router.delete('/conversations/:id', assistantController.deleteConversation);

export { router as assistantRoutes };
