const servicoService = require('../services/servicoService');

/**
 * Controller responsável pelas requisições da entidade Serviços.
 */
async function cadastrar(req, res, next) {
  try {
    const novoServico = await servicoService.cadastrar(req.body, req.user.id);
    return res.status(201).json({
      success: true,
      message: 'Serviço cadastrado com sucesso.',
      data: novoServico
    });
  } catch (error) {
    next(error);
  }
}

async function listar(req, res, next) {
  try {
    const servicos = await servicoService.listar(req.query, req.user);
    return res.status(200).json({
      success: true,
      total: servicos.length,
      data: servicos
    });
  } catch (error) {
    next(error);
  }
}

async function buscarPorId(req, res, next) {
  try {
    const servico = await servicoService.buscarPorId(req.params.id, req.user);
    return res.status(200).json({
      success: true,
      data: servico
    });
  } catch (error) {
    next(error);
  }
}

async function atualizar(req, res, next) {
  try {
    const servicoAtualizado = await servicoService.atualizar(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      message: 'Serviço atualizado com sucesso.',
      data: servicoAtualizado
    });
  } catch (error) {
    next(error);
  }
}

async function excluir(req, res, next) {
  try {
    await servicoService.excluir(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Serviço excluído com sucesso.'
    });
  } catch (error) {
    next(error);
  }
}

async function reagendar(req, res, next) {
  try {
    const servicoReagendado = await servicoService.reagendar(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      message: 'Serviço reagendado com sucesso.',
      data: servicoReagendado
    });
  } catch (error) {
    next(error);
  }
}

async function alocarFuncionarios(req, res, next) {
  try {
    const { funcionariosID } = req.body;
    if (!funcionariosID || !Array.isArray(funcionariosID)) {
      return res.status(400).json({
        success: false,
        message: 'O campo "funcionariosID" deve ser uma lista de IDs de funcionários.'
      });
    }

    const servicoAtualizado = await servicoService.alocarFuncionarios(req.params.id, funcionariosID);
    return res.status(200).json({
      success: true,
      message: 'Equipe de funcionários atualizada com sucesso no serviço.',
      data: servicoAtualizado
    });
  } catch (error) {
    next(error);
  }
}

async function adicionarDiaTrabalho(req, res, next) {
  try {
    const servicoAtualizado = await servicoService.adicionarDiaTrabalho(req.params.id, req.body, req.user);
    return res.status(201).json({
      success: true,
      message: 'Apontamento registrado no diário de execução com sucesso.',
      data: servicoAtualizado
    });
  } catch (error) {
    next(error);
  }
}

async function atualizarDiaTrabalho(req, res, next) {
  try {
    const servicoAtualizado = await servicoService.atualizarDiaTrabalho(
      req.params.id,
      req.params.diaId,
      req.body,
      req.user
    );
    return res.status(200).json({
      success: true,
      message: 'Dia de trabalho atualizado com sucesso.',
      data: servicoAtualizado
    });
  } catch (error) {
    next(error);
  }
}

async function alterarStatus(req, res, next) {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'O campo "status" é obrigatório.'
      });
    }

    const servicoAtualizado = await servicoService.alterarStatus(req.params.id, status);
    return res.status(200).json({
      success: true,
      message: `Status do serviço alterado para "${servicoAtualizado.status}" com sucesso.`,
      data: servicoAtualizado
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
  excluir,
  reagendar,
  alocarFuncionarios,
  adicionarDiaTrabalho,
  atualizarDiaTrabalho,
  alterarStatus
};
