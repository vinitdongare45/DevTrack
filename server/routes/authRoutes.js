import { Router } from 'express'
import { login, logout, me, register } from '../controllers/authController.js'
import requireAuth, { revokeAuthToken } from '../middleware/authMiddleware.js'
import csrfProtection from '../middleware/csrfMiddleware.js'
import validateBody from '../middleware/validateBody.js'
import { loginSchema, registerSchema } from '../validators/authSchemas.js'

const router = Router()

router.use(csrfProtection)
router.post('/register', validateBody(registerSchema), register)
router.post('/login', validateBody(loginSchema), login)
router.post('/logout', revokeAuthToken, logout)
router.get('/me', requireAuth, me)

export default router
