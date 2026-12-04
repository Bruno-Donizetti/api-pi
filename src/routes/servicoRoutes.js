const express = require('express');
const servicoController = require('../controllers/servicoController');
const authMiddleware = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Todas as rotas de serviços exigem usuário autenticado
router.use(authMiddleware);

/**
 * Rotas acessíveis tanto por Admin quanto por Funcionários alocados
 */
router.get('/', servicoController.listar);
router.get('/:id', servicoController.buscarPorId);
router.post('/:id/dias-trabalho', servicoController.adicionarDiaTrabalho);
router.patch('/:id/dias-trabalho/:diaId', servicoController.atualizarDiaTrabalho);

/**
 * Rotas administrativas exclusivas do proprietário (admin)
 */
router.post('/', requireRole('admin'), servicoController.cadastrar);
router.put('/:id', requireRole('admin'), servicoController.atualizar);
router.delete('/:id', requireRole('admin'), servicoController.excluir);
router.patch('/:id/reagendar', requireRole('admin'), servicoController.reagendar);
router.patch('/:id/funcionarios', requireRole('admin'), servicoController.alocarFuncionarios);
router.patch('/:id/status', requireRole('admin'), servicoController.alterarStatus);

module.exports = router;
