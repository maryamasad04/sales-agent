import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import {
  allowAllRoles,
  allowApprovalRoles,
  allowPreviewRoles,
  allowWriteRoles,
} from '../auth/auth.middleware';
import { IncentivesController } from './incentives.controller';
import { IncentivesService } from './incentives.service';
import { previewIncentiveSchema } from './incentives.validation';
import { RulesController } from './rules.controller';
import { IRulesRepository, PrismaRulesRepository } from './rules.repository';
import { RulesService } from './rules.service';
import {
  applicableRuleQuerySchema,
  createRuleSchema,
  listRulesQuerySchema,
  ruleIdParamSchema,
  updateDraftRuleSchema,
} from './rules.validation';

export function createIncentivesRouter(rulesRepo?: IRulesRepository): Router {
  const router = Router();
  const rRepo = rulesRepo || new PrismaRulesRepository();
  const rulesService = new RulesService(rRepo);
  const rulesController = new RulesController(rulesService);

  const incentivesService = new IncentivesService();
  const incentivesController = new IncentivesController(incentivesService);

  // POST /api/v1/incentive-rules/preview (Document 03 §7 line 269)
  router.post(
    '/preview',
    allowPreviewRoles,
    validateRequest({ body: previewIncentiveSchema }),
    incentivesController.preview
  );

  // Applicable rule for a period (must be before /:ruleId)
  router.get(
    '/applicable',
    allowAllRoles,
    validateRequest({ query: applicableRuleQuerySchema }),
    rulesController.getApplicable
  );

  // Rule Versioning Lifecycle (Document 03 §7 lines 257-267)
  router.post(
    '/',
    allowWriteRoles,
    validateRequest({ body: createRuleSchema }),
    rulesController.create
  );
  router.get(
    '/',
    allowAllRoles,
    validateRequest({ query: listRulesQuerySchema }),
    rulesController.list
  );
  router.get(
    '/:ruleId',
    allowAllRoles,
    validateRequest({ params: ruleIdParamSchema }),
    rulesController.getById
  );
  router.patch(
    '/:ruleId',
    allowWriteRoles,
    validateRequest({ params: ruleIdParamSchema, body: updateDraftRuleSchema }),
    rulesController.updateDraft
  );
  router.post(
    '/:ruleId/publish',
    allowApprovalRoles,
    validateRequest({ params: ruleIdParamSchema }),
    rulesController.publish
  );

  return router;
}

export default createIncentivesRouter();
