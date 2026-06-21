import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { validate } from '../middleware/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';
import { loginSchema } from '../validators/auth.validator';

const router = Router();

router.post(
  '/login',
  validate(loginSchema, 'body'),
  asyncHandler(authController.login),
);

export const authRouter = router;
