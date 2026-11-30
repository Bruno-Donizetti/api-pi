const { ObjectId } = require('mongodb');
const servicoModel = require('../models/servicoModel');
const funcionarioModel = require('../models/funcionarioModel');

const STATUS_SERVICO_VALIDOS = ['agendado', 'em_andamento', 'concluido', 'cancelado'];
const STATUS_DIA_VALIDOS = ['em_andamento', 'concluido', 'pendente', 'cancelado'];

/**
 * Valida a existência de uma lista de IDs de funcionários.
 */
async function validarFuncionarios(funcionariosID) {
  if (!funcionariosID || !Array.isArray(funcionariosID)) {
    return [];
  }

  for (const id of funcionariosID) {
    if (!ObjectId.isValid(id)) {
      const error = new Error(`ID de funcionário inválido: "${id}".`);
      error.status = 400;
      throw error;
    }

    const funcionario = await funcionarioModel.findById(id);
    if (!funcionario) {
      const error = new Error(`Funcionário com ID "${id}" não encontrado.`);
      error.status = 404;
      throw error;
    }

    if (!funcionario.ativo) {
      const error = new Error(`O funcionário "${funcionario.nome}" está desativado e não pode ser alocado.`);
      error.status = 400;
      throw error;
    }
  }

  return funcionariosID;
}

/**
 * Cadastra um novo serviço no sistema.
 */
async function cadastrar(dados, usuarioId) {
  if (!dados.titulo || dados.titulo.trim().length === 0) {
    const error = new Error('O título do serviço é obrigatório.');
    error.status = 400;
    throw error;
  }

  if (!dados.descricao || dados.descricao.trim().length === 0) {
    const error = new Error('A descrição do serviço é obrigatória.');
    error.status = 400;
    throw error;
  }

  if (!dados.dataInicio) {
    const error = new Error('A data de início do serviço é obrigatória.');
    error.status = 400;
    throw error;
  }

  const dataInicio = new Date(dados.dataInicio);
  if (isNaN(dataInicio.getTime())) {
    const error = new Error('Data de início inválida.');
    error.status = 400;
    throw error;
  }

  let dataFim = null;
  if (dados.dataFim) {
    dataFim = new Date(dados.dataFim);
    if (isNaN(dataFim.getTime())) {
      const error = new Error('Data de término inválida.');
      error.status = 400;
      throw error;
    }
    if (dataFim < dataInicio) {
      const error = new Error('A data de término não pode ser anterior à data de início.');
      error.status = 400;
      throw error;
    }
  }

  if (dados.valor !== undefined && dados.valor !== null) {
    const valorNum = Number(dados.valor);
    if (isNaN(valorNum) || valorNum < 0) {
      const error = new Error('O valor do serviço deve ser um número maior ou igual a zero.');
      error.status = 400;
      throw error;
    }
  }

  if (dados.status && !STATUS_SERVICO_VALIDOS.includes(dados.status)) {
    const error = new Error(`Status inválido. Valores aceitos: ${STATUS_SERVICO_VALIDOS.join(', ')}.`);
    error.status = 400;
    throw error;
  }

  // Valida funcionários se informados
  if (dados.funcionariosID && dados.funcionariosID.length > 0) {
    await validarFuncionarios(dados.funcionariosID);
  }

  return servicoModel.create({
    titulo: dados.titulo,
    descricao: dados.descricao,
    valor: dados.valor !== undefined ? Number(dados.valor) : 0,
    dataInicio,
    dataFim,
    status: dados.status || 'agendado',
    funcionariosID: dados.funcionariosID || [],
    criadoPor: usuarioId
  });
}

/**
 * Lista serviços com suporte a filtros e perfil do usuário.
 */
async function listar(filtros = {}, usuario = null) {
  const queryFilters = {};

  if (filtros.status) {
    if (!STATUS_SERVICO_VALIDOS.includes(filtros.status)) {
      const error = new Error(`Filtro de status inválido. Valores aceitos: ${STATUS_SERVICO_VALIDOS.join(', ')}.`);
      error.status = 400;
      throw error;
    }
    queryFilters.status = filtros.status;
  }

  if (filtros.dataDe) queryFilters.dataDe = filtros.dataDe;
  if (filtros.dataAte) queryFilters.dataAte = filtros.dataAte;
  if (filtros.busca) queryFilters.busca = filtros.busca.trim();

  // Se o usuário logado for funcionário comum (employee), filtra apenas os serviços onde ele está alocado
  if (usuario && usuario.role === 'employee') {
    const funcionario = await funcionarioModel.findByUsuarioId(usuario.id);
    if (funcionario) {
      queryFilters.funcionarioId = funcionario._id;
    } else {
      return []; // Funcionário sem registro associado
    }
  } else if (filtros.funcionarioId) {
    queryFilters.funcionarioId = filtros.funcionarioId;
  }

  return servicoModel.findAll(queryFilters);
}

/**
 * Busca serviço por ID e enriquece com dados resumidos dos funcionários alocados.
 */
async function buscarPorId(id) {
  if (!ObjectId.isValid(id)) {
    const error = new Error('ID de serviço inválido.');
    error.status = 400;
    throw error;
  }

  const servico = await servicoModel.findById(id);
  if (!servico) {
    const error = new Error('Serviço não encontrado.');
    error.status = 404;
    throw error;
  }

  // Popula dados dos funcionários alocados
  const funcionariosDetalhes = [];
  if (servico.funcionariosID && servico.funcionariosID.length > 0) {
    for (const fId of servico.funcionariosID) {
      const f = await funcionarioModel.findById(fId);
      if (f) {
        funcionariosDetalhes.push({
          id: f._id,
          nome: f.nome,
          telefone: f.telefone,
          ativo: f.ativo
        });
      }
    }
  }

  return {
    ...servico,
    equipe: funcionariosDetalhes
  };
}

/**
 * Atualiza campos gerais (título, descrição, valor).
 */
async function atualizar(id, dados) {
  await buscarPorId(id); // Garante existência

  const camposAtualizacao = {};

  if (dados.titulo !== undefined) {
    if (!dados.titulo.trim()) {
      const error = new Error('O título do serviço não pode ser vazio.');
      error.status = 400;
      throw error;
    }
    camposAtualizacao.titulo = dados.titulo.trim();
  }

  if (dados.descricao !== undefined) {
    if (!dados.descricao.trim()) {
      const error = new Error('A descrição do serviço não pode ser vazia.');
      error.status = 400;
      throw error;
    }
    camposAtualizacao.descricao = dados.descricao.trim();
  }

  if (dados.valor !== undefined && dados.valor !== null) {
    const valorNum = Number(dados.valor);
    if (isNaN(valorNum) || valorNum < 0) {
      const error = new Error('O valor do serviço deve ser um número maior ou igual a zero.');
      error.status = 400;
      throw error;
    }
    camposAtualizacao.valor = valorNum;
  }

  return servicoModel.update(id, camposAtualizacao);
}

/**
 * Reagenda o serviço (altera dataInicio e/ou dataFim).
 */
async function reagendar(id, { dataInicio, dataFim }) {
  const servico = await buscarPorId(id);

  if (!dataInicio) {
    const error = new Error('Nova data de início é obrigatória para reagendamento.');
    error.status = 400;
    throw error;
  }

  const novaDataInicio = new Date(dataInicio);
  if (isNaN(novaDataInicio.getTime())) {
    const error = new Error('Data de início inválida.');
    error.status = 400;
    throw error;
  }

  let novaDataFim = dataFim !== undefined ? (dataFim ? new Date(dataFim) : null) : servico.dataFim;
  if (novaDataFim && novaDataFim < novaDataInicio) {
    const error = new Error('A data de término não pode ser anterior à nova data de início.');
    error.status = 400;
    throw error;
  }

  return servicoModel.reagendar(id, { dataInicio: novaDataInicio, dataFim: novaDataFim });
}

/**
 * Aloca ou substitui a equipe de funcionários de um serviço ("Serviço grande").
 */
async function alocarFuncionarios(id, funcionariosID) {
  await buscarPorId(id);
  await validarFuncionarios(funcionariosID);

  return servicoModel.alocarFuncionarios(id, funcionariosID);
}

/**
 * Registra um dia de trabalho no diário de execução.
 */
async function adicionarDiaTrabalho(id, dadosDia, usuarioId) {
  const servico = await buscarPorId(id);

  if (!dadosDia.status || !STATUS_DIA_VALIDOS.includes(dadosDia.status)) {
    const error = new Error(`Status do dia de trabalho inválido. Valores aceitos: ${STATUS_DIA_VALIDOS.join(', ')}.`);
    error.status = 400;
    throw error;
  }

  let dataDia = new Date();
  if (dadosDia.data) {
    dataDia = new Date(dadosDia.data);
    if (isNaN(dataDia.getTime())) {
      const error = new Error('Data do dia de trabalho inválida.');
      error.status = 400;
      throw error;
    }
  }

  // Opcionalmente atualiza o status geral do serviço
  let novoStatusServico = null;
  if (dadosDia.atualizarStatusServico) {
    if (!STATUS_SERVICO_VALIDOS.includes(dadosDia.atualizarStatusServico)) {
      const error = new Error(`Status de serviço inválido. Valores aceitos: ${STATUS_SERVICO_VALIDOS.join(', ')}.`);
      error.status = 400;
      throw error;
    }
    novoStatusServico = dadosDia.atualizarStatusServico;
  } else if (servico.status === 'agendado') {
    // Se ainda estava apenas agendado e iniciou um dia, avança para "em_andamento"
    novoStatusServico = 'em_andamento';
  }

  return servicoModel.adicionarDiaTrabalho(
    id,
    {
      data: dataDia,
      status: dadosDia.status,
      observacao: dadosDia.observacao || '',
      registradoPor: usuarioId
    },
    novoStatusServico
  );
}

/**
 * Altera diretamente o status geral do serviço.
 */
async function alterarStatus(id, status) {
  await buscarPorId(id);

  if (!STATUS_SERVICO_VALIDOS.includes(status)) {
    const error = new Error(`Status de serviço inválido. Valores aceitos: ${STATUS_SERVICO_VALIDOS.join(', ')}.`);
    error.status = 400;
    throw error;
  }

  return servicoModel.alterarStatus(id, status);
}

module.exports = {
  cadastrar,
  listar,
  buscarPorId,
  atualizar,
  reagendar,
  alocarFuncionarios,
  adicionarDiaTrabalho,
  alterarStatus
};
