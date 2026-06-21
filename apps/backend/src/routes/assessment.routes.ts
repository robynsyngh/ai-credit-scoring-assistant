import { Router } from 'express';
import { assessmentController } from '../controllers/assessment.controller';
import { validate } from '../middleware/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';
import {
  applicantIdParamSchema,
  idParamSchema,
} from '../validators/applicant.validator';
import {
  askQuestionSchema,
  simulationSchema,
} from '../validators/assessment.validator';

const router = Router();

// List all assessments for the authenticated user.
router.get('/', asyncHandler(assessmentController.list));

// Bias/fairness report across income-type segments (bonus feature).
// Declared before "/:id" so the literal path is not captured as an id.
router.get('/fairness', asyncHandler(assessmentController.fairness));

// Run a new assessment for an applicant.
router.post(
  '/:applicantId',
  validate(applicantIdParamSchema, 'params'),
  asyncHandler(assessmentController.create),
);

// What-If simulator for an applicant (bonus feature).
router.post(
  '/:applicantId/simulate',
  validate(applicantIdParamSchema, 'params'),
  validate(simulationSchema, 'body'),
  asyncHandler(assessmentController.simulate),
);

// Fetch a single assessment with full detail.
router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(assessmentController.getById),
);

// Ask a follow-up question about an assessment.
router.post(
  '/:id/ask',
  validate(idParamSchema, 'params'),
  validate(askQuestionSchema, 'body'),
  asyncHandler(assessmentController.ask),
);

// Download the underwriter PDF report (bonus feature).
router.get(
  '/:id/report',
  validate(idParamSchema, 'params'),
  asyncHandler(assessmentController.downloadReport),
);

export const assessmentRouter = router;
