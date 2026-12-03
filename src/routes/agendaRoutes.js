const express = require('express');
const agendaController = require('../controllers/agendaController');
const authMiddleware = require('../middlewares/authMiddleware');

const router = express.Router();

// Todas as rotas de agenda exigem usuário autenticado
router.use(authMiddleware);

/**
 * Rotas de Agenda e Compromissos
 * GET /api/agenda          -> Visões dia, semana, mes ou intervalo customizado
 * GET /api/agenda/proximos -> Próximos compromissos pendentes em ordem cronológica
 */
router.get('/', agendaController.consultarAgenda);
router.get('/proximos', agendaController.listarProximos);

module.exports = router;
