const express = require('express');
const funcionarioController = require('../controllers/funcionarioController');
const authMiddleware = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Todas as rotas de gerenciamento de funcionários exigem autenticação do proprietário/admin
router.use(authMiddleware);
router.use(requireRole('admin'));

/**
 * Rotas de Funcionários
 */
router.post('/', funcionarioController.cadastrar);
router.get('/', funcionarioController.listar);
router.get('/:id', funcionarioController.buscarPorId);
router.put('/:id', funcionarioController.atualizar);
router.patch('/:id/status', funcionarioController.alterarStatus);
router.post('/:id/usuario', funcionarioController.criarAcessoUsuario);

module.exports = router;
