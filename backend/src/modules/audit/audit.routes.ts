import { NextFunction, Request, Response, Router } from 'express';
import { allowAuditRoles } from '../auth/auth.middleware';
import { IAuditRepository, PrismaAuditRepository } from './audit.repository';
import { AuditService } from './audit.service';

export function createAuditRouter(auditRepo?: IAuditRepository): Router {
  const router = Router();
  const repo = auditRepo || new PrismaAuditRepository();
  const service = new AuditService(repo);

  router.get('/', allowAuditRoles, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const entityType = req.query.entityType as string | undefined;
      const entityId = req.query.entityId as string | undefined;
      const action = req.query.action as string | undefined;

      const result = await service.listLogs({
        page,
        limit,
        entityType,
        entityId,
        action,
      });

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export default createAuditRouter();
