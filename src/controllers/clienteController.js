const clienteService = require('../services/clienteService');

/**
 * Controller responsável pelas requisições da entidade Cliente.
 */
async function cadastrar(req, res, next) {
  try {
    const novoCliente = await clienteService.cadastrar(req.body);
    return res.status(201).json({
      success: true,
      message: 'Cliente cadastrado com sucesso.',
      data: novoCliente
    });
  } catch (error) {
    next(error);
  }
}

async function listar(req, res, next) {
  try {
    const clientes = await clienteService.listar(req.query);
    return res.status(200).json({
      success: true,
      total: clientes.length,
      data: clientes
    });
  } catch (error) {
    next(error);
  }
}

async function buscarPorId(req, res, next) {
  try {
    const cliente = await clienteService.buscarPorId(req.params.id);
    return res.status(200).json({
      success: true,
      data: cliente
    });
  } catch (error) {
    next(error);
  }
}

async function atualizar(req, res, next) {
  try {
    const clienteAtualizado = await clienteService.atualizar(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      message: 'Dados do cliente atualizados com sucesso.',
      data: clienteAtualizado
    });
  } catch (error) {
    next(error);
  }
}

async function excluir(req, res, next) {
  try {
    await clienteService.excluir(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Cliente excluído com sucesso.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  cadastrar,
  listar,
  buscarPorId,
  atualizar,
  excluir
};
