import 'express';

declare global {
  namespace Express {
    interface Request {
      /** Injected by auth.middleware from a verified JWT Bearer token. */
      userId: string;
    }
  }
}

export {};
