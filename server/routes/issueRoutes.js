import { Router } from 'express'
import {
  createIssue,
  deleteIssue,
  getIssue,
  listIssues,
  updateIssue,
} from '../controllers/issueController.js'
import requireAuth from '../middleware/authMiddleware.js'
import csrfProtection from '../middleware/csrfMiddleware.js'
import validateBody, {
  validateParams,
  validateQuery,
} from '../middleware/validateBody.js'
import {
  createIssueSchema,
  issueParamsSchema,
  issueQuerySchema,
  updateIssueSchema,
} from '../validators/issueSchemas.js'

const router = Router()

router.use(csrfProtection, requireAuth)
router
  .route('/')
  .get(validateQuery(issueQuerySchema), listIssues)
  .post(validateBody(createIssueSchema), createIssue)

router
  .route('/:id')
  .all(validateParams(issueParamsSchema))
  .get(getIssue)
  .patch(validateBody(updateIssueSchema), updateIssue)
  .delete(deleteIssue)

export default router
