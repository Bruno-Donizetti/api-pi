const funcionarioService = require('../services/funcionarioService');

/**
 * Controller responsável pelas requisições da entidade Funcionário.
 */
async function cadastrar(req, res, next) {
  try {
    const novoFuncionario = await funcionarioService.cadastrar(req.body);
    return res.status(201).json({
      success: true,
      message: 'Funcionário cadastrado com sucesso.',
      data: novoFuncionario
    });
  } catch (error) {
    next(error);
  }
}

async function listar(req, res, next) {
  try {
    const funcionarios = await funcionarioService.listar(req.query);
    return res.status(200).json({
      success: true,
      total: funcionarios.length,
      data: funcionarios
    });
  } catch (error) {
    next(error);
  }
}

async function buscarPorId(req, res, next) {
  try {
    const funcionario = await funcionarioService.buscarPorId(req.params.id);
    return res.status(200).json({
      success: true,
      data: funcionario
    });
  } catch (error) {
    next(error);
  }
}

async function atualizar(req, res, next) {
  try {
    const funcionarioAtualizado = await funcionarioService.atualizar(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      message: 'Dados do funcionário atualizados com sucesso.',
      data: funcionarioAtualizado
    });
  } catch (error) {
    next(error);
  }
}

async function alterarStatus(req, res, next) {
  try {
    const { ativo } = req.body;
    if (ativo === undefined) {
      return res.status(400).json({
        success: false,
        message: 'O campo "ativo" (true/false) é obrigatório.'
      });
    }

    const funcionarioAtualizado = await funcionarioService.alterarStatus(req.params.id, ativo);
    return res.status(200).json({
      success: true,
      message: `Funcionário ${funcionarioAtualizado.ativo ? 'ativado' : 'desativado'} com sucesso.`,
      data: funcionarioAtualizado
    });
  } catch (error) {
    next(error);
  }
}

async function criarAcessoUsuario(req, res, next) {
  try {
    const resultado = await funcionarioService.criarAcessoUsuario(req.params.id, req.body);
    return res.status(201).json({
      success: true,
      message: 'Acesso de usuário criado com sucesso para o funcionário.',
      data: resultado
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
  alterarStatus,
  criarAcessoUsuario
};
