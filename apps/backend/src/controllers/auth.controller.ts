import type { Request, Response } from 'express';
import type { LoginDto } from '../validators/auth.validator';
import { authService, type AuthService } from '../services/auth.service';

export class AuthController {
  constructor(private readonly service: AuthService = authService) {}

  login = async (req: Request, res: Response): Promise<void> => {
    const { userId, password } = req.body as LoginDto;
    const session = this.service.login(userId, password);
    res.json(session);
  };
}

export const authController = new AuthController();
