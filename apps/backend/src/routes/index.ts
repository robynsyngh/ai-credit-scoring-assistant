import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { llmService } from '../services/llm.service';
import { applicantRouter } from './applicant.routes';
import { assessmentRouter } from './assessment.routes';
import { authRouter } from './auth.routes';

const router = Router();

// Public health check (no auth required).
router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    llmConfigured: llmService.isConfigured,
    llmProvider: llmService.provider,
    timestamp: new Date().toISOString(),
  });
});

// Public login — issues a signed JWT.
router.use('/auth', authRouter);

// All resource routes require a verified JWT.
router.use('/applicants', authMiddleware, applicantRouter);
router.use('/assessments', authMiddleware, assessmentRouter);

export const apiRouter = router;
