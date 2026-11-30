const express = require('express');
const authController = require('../controllers/authController');
const authMiddleware = require('../middlewares/authMiddleware');

const router = express.Router();

/**
 * Rotas de autenticação
 * POST /api/auth/login -> Autentica username e password
 * GET  /api/auth/me    -> Retorna dados do usuário autenticado (protegida por Bearer token)
 */
router.post('/login', authController.login);
router.get('/me', authMiddleware, authController.me);

module.exports = router;
