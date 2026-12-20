import { Router } from 'express';

import { oblasts, search } from './settlements.controller.js';

export const settlementsRouter = Router();

settlementsRouter.get('/oblasts', oblasts);
settlementsRouter.get('/', search);
