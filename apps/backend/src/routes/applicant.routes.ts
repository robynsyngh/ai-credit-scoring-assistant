import { Router } from 'express';
import { applicantController } from '../controllers/applicant.controller';
import { validate } from '../middleware/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';
import {
  createApplicantSchema,
  idParamSchema,
} from '../validators/applicant.validator';

const router = Router();

router.post(
  '/',
  validate(createApplicantSchema, 'body'),
  asyncHandler(applicantController.create),
);

router.get('/', asyncHandler(applicantController.list));

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(applicantController.getById),
);

export const applicantRouter = router;
