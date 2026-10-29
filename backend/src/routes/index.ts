import { Router } from 'express';
import healthRoute from './health.route';
import v1Router, { createV1Router, V1RouterDependencies } from './v1';

export function createApiRouter(deps?: V1RouterDependencies): Router {
  const apiRouter = Router();
  apiRouter.use('/', healthRoute);
  apiRouter.use('/v1', deps ? createV1Router(deps) : v1Router);
  return apiRouter;
}

const apiRouter = createApiRouter();
export default apiRouter;
