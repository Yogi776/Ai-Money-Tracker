import { Router, Request, Response, NextFunction } from 'express';
import { loansService } from './loans.service.js';
import { requireAuth } from '../../utils/requireAuth.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

router.use(authenticate);

// ── Loan CRUD ─────────────────────────────────────────────────

/**
 * @swagger
 * /api/v1/loans:
 *   get:
 *     tags: [Loans]
 *     summary: List all loans for the authenticated user
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, closed]
 *         description: Filter by loan status
 *       - in: query
 *         name: loanType
 *         schema:
 *           type: string
 *           enum: [personal, home, auto, education, credit_card, other]
 *         description: Filter by loan type
 *     responses:
 *       200:
 *         description: List of loans
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 loans:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Loan'
 *       401:
 *         description: Unauthorized
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const { status, loanType } = req.query;
    const loans = await loansService.getAll(userId, {
      status: status as string | undefined,
      loanType: loanType as string | undefined,
    });
    res.json({ loans });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/v1/loans/{id}:
 *   get:
 *     tags: [Loans]
 *     summary: Get loan detail with dashboard KPIs and amortization schedule
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Loan ID
 *     responses:
 *       200:
 *         description: Loan detail with dashboard and schedule
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 loan:
 *                   $ref: '#/components/schemas/Loan'
 *                 dashboard:
 *                   $ref: '#/components/schemas/LoanDashboard'
 *                 schedule:
 *                   type: array
 *                   items:
 *                     type: object
 *       404:
 *         description: Loan not found
 *       401:
 *         description: Unauthorized
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const result = await loansService.getDashboard(userId, String(req.params.id));
    res.json(result);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/v1/loans:
 *   post:
 *     tags: [Loans]
 *     summary: Create a new loan
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - loanName
 *               - loanType
 *               - principalAmount
 *               - interestRateAnnual
 *               - interestType
 *               - tenureMonths
 *               - startDate
 *             properties:
 *               loanName:
 *                 type: string
 *               lenderName:
 *                 type: string
 *               loanType:
 *                 type: string
 *                 enum: [personal, home, auto, education, credit_card, other]
 *               principalAmount:
 *                 type: number
 *               interestRateAnnual:
 *                 type: number
 *                 description: APR %
 *               interestType:
 *                 type: string
 *                 enum: [reducing_balance, simple_interest]
 *               tenureMonths:
 *                 type: integer
 *               startDate:
 *                 type: string
 *                 format: date
 *               emiDayOfMonth:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 28
 *               prepaymentAllowed:
 *                 type: boolean
 *               prepaymentPenaltyPercent:
 *                 type: number
 *               foreclosureFeeFlat:
 *                 type: number
 *               notes:
 *                 type: string
 *     responses:
 *       201:
 *         description: Loan created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 loan:
 *                   $ref: '#/components/schemas/Loan'
 *       401:
 *         description: Unauthorized
 */
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const loan = await loansService.create(userId, req.body);
    res.status(201).json({ loan });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/v1/loans/{id}:
 *   put:
 *     tags: [Loans]
 *     summary: Update an existing loan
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
 *             properties:
 *               loanName:
 *                 type: string
 *               lenderName:
 *                 type: string
 *               loanType:
 *                 type: string
 *               principalAmount:
 *                 type: number
 *               interestRateAnnual:
 *                 type: number
 *               interestType:
 *                 type: string
 *               tenureMonths:
 *                 type: integer
 *               startDate:
 *                 type: string
 *                 format: date
 *               notes:
 *                 type: string
 *     responses:
 *       200:
 *         description: Loan updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 loan:
 *                   $ref: '#/components/schemas/Loan'
 *       404:
 *         description: Loan not found
 *       401:
 *         description: Unauthorized
 */
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const loan = await loansService.update(userId, String(req.params.id), req.body);
    res.json({ loan });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/v1/loans/{id}:
 *   delete:
 *     tags: [Loans]
 *     summary: Soft delete a loan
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
 *         description: Loan deleted
 *       404:
 *         description: Loan not found
 *       401:
 *         description: Unauthorized
 */
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    await loansService.softDelete(userId, String(req.params.id));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// ── Payments ──────────────────────────────────────────────────

/**
 * @swagger
 * /api/v1/loans/{id}/payments:
 *   get:
 *     tags: [Loans]
 *     summary: List all payments for a loan
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Loan ID
 *     responses:
 *       200:
 *         description: List of payments
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 payments:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/LoanPayment'
 *       404:
 *         description: Loan not found
 *       401:
 *         description: Unauthorized
 */
router.get('/:id/payments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const payments = await loansService.getPayments(userId, String(req.params.id));
    res.json({ payments });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/v1/loans/{id}/payments:
 *   post:
 *     tags: [Loans]
 *     summary: Add a payment to a loan
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Loan ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - paymentDate
 *               - amount
 *               - paymentType
 *             properties:
 *               paymentDate:
 *                 type: string
 *                 format: date
 *               amount:
 *                 type: number
 *                 minimum: 0.01
 *               paymentType:
 *                 type: string
 *                 enum: [emi, prepayment, fee]
 *               notes:
 *                 type: string
 *     responses:
 *       201:
 *         description: Payment created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 payment:
 *                   $ref: '#/components/schemas/LoanPayment'
 *       400:
 *         description: Invalid input
 *       404:
 *         description: Loan not found
 *       401:
 *         description: Unauthorized
 */
router.post('/:id/payments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const payment = await loansService.addPayment(userId, String(req.params.id), req.body);
    res.status(201).json({ payment });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/v1/loans/{id}/payments/{pid}:
 *   put:
 *     tags: [Loans]
 *     summary: Update an existing payment
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Loan ID
 *       - in: path
 *         name: pid
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Payment ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               paymentDate:
 *                 type: string
 *                 format: date
 *               amount:
 *                 type: number
 *                 minimum: 0.01
 *               paymentType:
 *                 type: string
 *                 enum: [emi, prepayment, fee]
 *               notes:
 *                 type: string
 *     responses:
 *       200:
 *         description: Payment updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 payment:
 *                   $ref: '#/components/schemas/LoanPayment'
 *       400:
 *         description: Invalid input
 *       404:
 *         description: Payment or loan not found
 *       401:
 *         description: Unauthorized
 */
router.put('/:id/payments/:pid', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const payment = await loansService.updatePayment(userId, String(req.params.id), String(req.params.pid), req.body);
    res.json({ payment });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/v1/loans/{id}/payments/{pid}:
 *   delete:
 *     tags: [Loans]
 *     summary: Delete a payment
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Loan ID
 *       - in: path
 *         name: pid
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Payment ID
 *     responses:
 *       204:
 *         description: Payment deleted
 *       404:
 *         description: Payment or loan not found
 *       401:
 *         description: Unauthorized
 */
router.delete('/:id/payments/:pid', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    await loansService.deletePayment(userId, String(req.params.id), String(req.params.pid));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// ── Recommendations ───────────────────────────────────────────

/**
 * @swagger
 * /api/v1/loans/{id}/recommendations:
 *   get:
 *     tags: [Loans]
 *     summary: Get loan optimization recommendations and scenarios
 *     description: Returns baseline, optimization scenarios, tenure comparison, savings grid, and personalized tips
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Loan ID
 *       - in: query
 *         name: extraPerMonth
 *         schema:
 *           type: number
 *         description: Extra monthly payment amount
 *       - in: query
 *         name: lumpSum
 *         schema:
 *           type: number
 *         description: Lump sum prepayment amount
 *       - in: query
 *         name: lumpSumMonth
 *         schema:
 *           type: integer
 *         description: Month index to apply lump sum
 *       - in: query
 *         name: reduceMonths
 *         schema:
 *           type: integer
 *         description: Number of months to reduce tenure by
 *       - in: query
 *         name: increaseEmiBy
 *         schema:
 *           type: number
 *         description: Amount to increase EMI by
 *       - in: query
 *         name: targetCloseDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Target loan close date
 *       - in: query
 *         name: tenureA
 *         schema:
 *           type: integer
 *         description: First tenure (months) for comparison
 *       - in: query
 *         name: tenureB
 *         schema:
 *           type: integer
 *         description: Second tenure (months) for comparison
 *     responses:
 *       200:
 *         description: Recommendations with scenarios, comparison, and tips
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 baseline:
 *                   type: object
 *                 scenarios:
 *                   type: array
 *                   items:
 *                     type: object
 *                 bestScenario:
 *                   type: object
 *                   nullable: true
 *                 bestExplanation:
 *                   type: string
 *                 tips:
 *                   type: array
 *                   items:
 *                     type: string
 *                 tenureComparison:
 *                   type: object
 *                   nullable: true
 *                 tenureSavingsGrid:
 *                   type: object
 *       404:
 *         description: Loan not found
 *       401:
 *         description: Unauthorized
 */
router.get('/:id/recommendations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = requireAuth(req);
    const params = {
      extraPerMonth: req.query.extraPerMonth ? Number(req.query.extraPerMonth) : undefined,
      lumpSum: req.query.lumpSum ? Number(req.query.lumpSum) : undefined,
      lumpSumMonth: req.query.lumpSumMonth ? Number(req.query.lumpSumMonth) : undefined,
      reduceMonths: req.query.reduceMonths ? Number(req.query.reduceMonths) : undefined,
      increaseEmiBy: req.query.increaseEmiBy ? Number(req.query.increaseEmiBy) : undefined,
      targetCloseDate: req.query.targetCloseDate as string | undefined,
      tenureA: req.query.tenureA ? Number(req.query.tenureA) : undefined,
      tenureB: req.query.tenureB ? Number(req.query.tenureB) : undefined,
    };
    const result = await loansService.getRecommendations(userId, String(req.params.id), params);
    // Strip schedule arrays to keep response size manageable
    const { baseline, scenarios, bestScenario, bestExplanation, tips, tenureComparison, tenureSavingsGrid } = result;
    res.json({
      baseline: { ...baseline, schedule: undefined },
      scenarios: scenarios.map(s => ({ ...s, schedule: undefined })),
      bestScenario: bestScenario ? { ...bestScenario, schedule: undefined } : null,
      bestExplanation,
      tips,
      tenureComparison,
      tenureSavingsGrid,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
