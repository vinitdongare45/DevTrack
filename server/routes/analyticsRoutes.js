import { Router } from 'express'
import analyticsSummary from '../controllers/analyticsController.js'
import requireAuth from '../middleware/authMiddleware.js'

const router = Router()

router.get('/summary', requireAuth, analyticsSummary)

export default router
