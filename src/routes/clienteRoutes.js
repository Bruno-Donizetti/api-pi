const express = require('express');
const clienteController = require('../controllers/clienteController');
const authMiddleware = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Todas as rotas de clientes exigem autenticação do administrador/proprietário
router.use(authMiddleware);
router.use(requireRole('admin'));

/**
 * Rotas de Clientes
 */
router.post('/', clienteController.cadastrar);
router.get('/', clienteController.listar);
router.get('/:id', clienteController.buscarPorId);
router.put('/:id', clienteController.atualizar);
router.delete('/:id', clienteController.excluir);

module.exports = router;
