import { NextFunction, Request, Response, Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { createAuthMiddleware } from './auth.middleware';
import { IAuthRepository, PrismaAuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { loginSchema } from './auth.validation';

export function createAuthRouter(authRepo?: IAuthRepository): Router {
  const router = Router();
  const repo = authRepo || new PrismaAuthRepository();
  const service = new AuthService(repo);
  const requireAuth = createAuthMiddleware(service);

  router.post('/login', validateRequest({ body: loginSchema }), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userAgentSummary = req.headers['user-agent']?.substring(0, 200);
      const ipAddress = req.ip;

      const result = await service.login(req.body, { userAgentSummary, ipAddress });
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post('/logout', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      const sessionHeader = req.headers['x-session-token'];
      let token: string | undefined;

      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7).trim();
      } else if (typeof sessionHeader === 'string') {
        token = sessionHeader.trim();
      }

      if (token) {
        await service.logout(token);
      }
      res.status(200).json({ message: 'Successfully logged out.' });
    } catch (error) {
      next(error);
    }
  });

  router.get('/me', requireAuth, async (req: Request, res: Response) => {
    res.status(200).json(req.user);
  });

  return router;
}

export default createAuthRouter();
