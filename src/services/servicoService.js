const { ObjectId } = require('mongodb');
const servicoModel = require('../models/servicoModel');
const funcionarioModel = require('../models/funcionarioModel');
const clienteModel = require('../models/clienteModel');

const STATUS_SERVICO_VALIDOS = ['agendado', 'em_andamento', 'concluido', 'cancelado'];
const STATUS_DIA_VALIDOS = ['agendado', 'em_andamento', 'concluido', 'pendente', 'cancelado'];

/**
 * Cria um erro HTTP padronizado para a camada de serviço.
 */
function createHttpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/**
 * Calcula o status geral do serviço com base nos dias de execução (RF16).
 * Retorna "concluido" quando todos os dias estão concluídos, "em_andamento" quando há execução iniciada,
 * ou null quando deve manter o status atual (ex: serviço cancelado ou todos os dias apenas agendados).
 */
function calcularStatusPorDias(diasTrabalho, statusAtual) {
  if (statusAtual === 'cancelado' || !diasTrabalho || diasTrabalho.length === 0) {
    return null;
  }

  const todosConcluidos = diasTrabalho.every((dia) => dia.status === 'concluido');
  if (todosConcluidos) {
    return 'concluido';
  }

  const execucaoIniciada = diasTrabalho.some((dia) => dia.status !== 'agendado');
  if (execucaoIniciada) {
    return 'em_andamento';
  }

  return null;
}

/**
 * Garante que um usuário funcionário só acesse ou atualize serviços nos quais está alocado.
 */
async function garantirAcessoAoServico(servico, usuario) {
  if (!usuario || usuario.role !== 'employee') {
    return;
  }

  const funcionario = await funcionarioModel.findByUsuarioId(usuario.id);
  const estaAlocado =
    funcionario &&
    (servico.funcionariosID || []).some((fId) => fId.toString() === funcionario._id.toString());

  if (!estaAlocado) {
    throw createHttpError('Acesso negado. Você não está alocado neste serviço.', 403);
  }
}

/**
 * Valida a existência de uma lista de IDs de funcionários ativos.
 */
async function validarFuncionarios(funcionariosID) {
  if (!funcionariosID || !Array.isArray(funcionariosID)) {
    return [];
  }

  for (const id of funcionariosID) {
    if (!ObjectId.isValid(id)) {
      throw createHttpError(`ID de funcionário inválido: "${id}".`, 400);
    }

    const funcionario = await funcionarioModel.findById(id);
    if (!funcionario) {
      throw createHttpError(`Funcionário com ID "${id}" não encontrado.`, 404);
    }

    if (!funcionario.ativo) {
      throw createHttpError(`O funcionário "${funcionario.nome}" está desativado e não pode ser alocado.`, 400);
    }
  }

  return funcionariosID;
}

/**
 * Valida se o clienteId informado (quando presente) existe na coleção de clientes.
 */
async function validarCliente(clienteId) {
  if (clienteId === undefined || clienteId === null || clienteId === '') {
    return null;
  }

  if (!ObjectId.isValid(clienteId)) {
    throw createHttpError('ID de cliente inválido.', 400);
  }

  const cliente = await clienteModel.findById(clienteId);
  if (!cliente) {
    throw createHttpError('Cliente não encontrado.', 404);
  }

  return cliente._id;
}

/**
 * Valida e normaliza a lista inicial de dias de trabalho informada no cadastro (RF02).
 */
function validarDiasTrabalhoIniciais(diasTrabalho, usuarioId) {
  if (diasTrabalho === undefined || diasTrabalho === null) {
    return [];
  }

  if (!Array.isArray(diasTrabalho)) {
    throw createHttpError('O campo "diasTrabalho" deve ser uma lista de dias.', 400);
  }

  return diasTrabalho.map((dia, index) => {
    if (!dia || !dia.data) {
      throw createHttpError(`A data é obrigatória no item ${index + 1} de "diasTrabalho".`, 400);
    }

    const dataValida = new Date(dia.data);
    if (isNaN(dataValida.getTime())) {
      throw createHttpError(`Data inválida no item ${index + 1} de "diasTrabalho".`, 400);
    }

    const statusDia = dia.status || 'agendado';
    if (!STATUS_DIA_VALIDOS.includes(statusDia)) {
      throw createHttpError(
        `Status inválido no dia ${index + 1}. Valores aceitos: ${STATUS_DIA_VALIDOS.join(', ')}.`,
        400
      );
    }

    return {
      data: dataValida,
      status: statusDia,
      observacao: dia.observacao ? String(dia.observacao) : '',
      registradoPor: usuarioId
    };
  });
}

/**
 * Cadastra um novo serviço no sistema.
 */
async function cadastrar(dados, usuarioId) {
  if (!dados.titulo || dados.titulo.trim().length === 0) {
    throw createHttpError('O título do serviço é obrigatório.', 400);
  }

  if (!dados.descricao || dados.descricao.trim().length === 0) {
    throw createHttpError('A descrição do serviço é obrigatória.', 400);
  }

  if (!dados.dataInicio) {
    throw createHttpError('A data de início do serviço é obrigatória.', 400);
  }

  const dataInicio = new Date(dados.dataInicio);
  if (isNaN(dataInicio.getTime())) {
    throw createHttpError('Data de início inválida.', 400);
  }

  let dataFim = null;
  if (dados.dataFim) {
    dataFim = new Date(dados.dataFim);
    if (isNaN(dataFim.getTime())) {
      throw createHttpError('Data de término inválida.', 400);
    }
    if (dataFim < dataInicio) {
      throw createHttpError('A data de término não pode ser anterior à data de início.', 400);
    }
  }

  if (dados.valor !== undefined && dados.valor !== null) {
    const valorNum = Number(dados.valor);
    if (isNaN(valorNum) || valorNum < 0) {
      throw createHttpError('O valor do serviço deve ser um número maior ou igual a zero.', 400);
    }
  }

  if (dados.status && !STATUS_SERVICO_VALIDOS.includes(dados.status)) {
    throw createHttpError(`Status inválido. Valores aceitos: ${STATUS_SERVICO_VALIDOS.join(', ')}.`, 400);
  }

  if (dados.funcionariosID && dados.funcionariosID.length > 0) {
    await validarFuncionarios(dados.funcionariosID);
  }

  const clienteObjectId = await validarCliente(dados.clienteId);
  const diasIniciais = validarDiasTrabalhoIniciais(dados.diasTrabalho, usuarioId);
  const statusInicial = dados.status || calcularStatusPorDias(diasIniciais, 'agendado') || 'agendado';

  return servicoModel.create({
    titulo: dados.titulo,
    descricao: dados.descricao,
    tipoMovel: dados.tipoMovel || null,
    endereco: dados.endereco || null,
    valor: dados.valor !== undefined ? Number(dados.valor) : 0,
    dataInicio,
    dataFim,
    status: statusInicial,
    clienteId: clienteObjectId,
    funcionariosID: dados.funcionariosID || [],
    diasTrabalho: diasIniciais,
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
      throw createHttpError(`Filtro de status inválido. Valores aceitos: ${STATUS_SERVICO_VALIDOS.join(', ')}.`, 400);
    }
    queryFilters.status = filtros.status;
  }

  if (filtros.dataDe) queryFilters.dataDe = filtros.dataDe;
  if (filtros.dataAte) queryFilters.dataAte = filtros.dataAte;
  if (filtros.busca) queryFilters.busca = filtros.busca.trim();

  if (filtros.clienteId) {
    if (!ObjectId.isValid(filtros.clienteId)) {
      throw createHttpError('ID de cliente inválido para filtro.', 400);
    }
    queryFilters.clienteId = filtros.clienteId;
  }

  // Funcionário comum visualiza apenas os serviços onde está alocado
  if (usuario && usuario.role === 'employee') {
    const funcionario = await funcionarioModel.findByUsuarioId(usuario.id);
    if (!funcionario) {
      return [];
    }
    queryFilters.funcionarioId = funcionario._id;
  } else if (filtros.funcionarioId) {
    queryFilters.funcionarioId = filtros.funcionarioId;
  }

  return servicoModel.findAll(queryFilters);
}

/**
 * Busca serviço por ID e enriquece com dados resumidos do cliente e dos funcionários alocados.
 */
async function buscarPorId(id, usuario = null) {
  if (!ObjectId.isValid(id)) {
    throw createHttpError('ID de serviço inválido.', 400);
  }

  const servico = await servicoModel.findById(id);
  if (!servico) {
    throw createHttpError('Serviço não encontrado.', 404);
  }

  await garantirAcessoAoServico(servico, usuario);

  let clienteDetalhes = null;
  if (servico.clienteId) {
    const c = await clienteModel.findById(servico.clienteId);
    if (c) {
      clienteDetalhes = {
        id: c._id,
        nome: c.nome,
        telefone: c.telefone,
        endereco: c.endereco
      };
    }
  }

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
    cliente: clienteDetalhes,
    equipe: funcionariosDetalhes
  };
}

/**
 * Atualiza campos gerais (título, descrição, tipoMovel, endereco, valor, clienteId).
 */
async function atualizar(id, dados) {
  await buscarPorId(id);

  const camposAtualizacao = {};

  if (dados.titulo !== undefined) {
    if (!dados.titulo.trim()) {
      throw createHttpError('O título do serviço não pode ser vazio.', 400);
    }
    camposAtualizacao.titulo = dados.titulo.trim();
  }

  if (dados.descricao !== undefined) {
    if (!dados.descricao.trim()) {
      throw createHttpError('A descrição do serviço não pode ser vazia.', 400);
    }
    camposAtualizacao.descricao = dados.descricao.trim();
  }

  if (dados.tipoMovel !== undefined) {
    camposAtualizacao.tipoMovel = dados.tipoMovel ? dados.tipoMovel.trim() : null;
  }

  if (dados.endereco !== undefined) {
    camposAtualizacao.endereco = dados.endereco ? dados.endereco.trim() : null;
  }

  if (dados.clienteId !== undefined) {
    camposAtualizacao.clienteId = await validarCliente(dados.clienteId);
  }

  if (dados.valor !== undefined && dados.valor !== null) {
    const valorNum = Number(dados.valor);
    if (isNaN(valorNum) || valorNum < 0) {
      throw createHttpError('O valor do serviço deve ser um número maior ou igual a zero.', 400);
    }
    camposAtualizacao.valor = valorNum;
  }

  return servicoModel.update(id, camposAtualizacao);
}

/**
 * Exclui um serviço existente.
 */
async function excluir(id) {
  if (!ObjectId.isValid(id)) {
    throw createHttpError('ID de serviço inválido.', 400);
  }

  const servico = await servicoModel.findById(id);
  if (!servico) {
    throw createHttpError('Serviço não encontrado.', 404);
  }

  await servicoModel.remove(id);
}

/**
 * Reagenda o serviço (altera dataInicio e/ou dataFim).
 */
async function reagendar(id, { dataInicio, dataFim }) {
  const servico = await buscarPorId(id);

  if (!dataInicio) {
    throw createHttpError('Nova data de início é obrigatória para reagendamento.', 400);
  }

  const novaDataInicio = new Date(dataInicio);
  if (isNaN(novaDataInicio.getTime())) {
    throw createHttpError('Data de início inválida.', 400);
  }

  const novaDataFim = dataFim !== undefined ? (dataFim ? new Date(dataFim) : null) : servico.dataFim;
  if (novaDataFim && isNaN(novaDataFim.getTime())) {
    throw createHttpError('Data de término inválida.', 400);
  }

  if (novaDataFim && novaDataFim < novaDataInicio) {
    throw createHttpError('A data de término não pode ser anterior à nova data de início.', 400);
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
 * Registra um dia de trabalho no diário de execução e recalcula o status geral do serviço.
 */
async function adicionarDiaTrabalho(id, dadosDia, usuario) {
  const servico = await buscarPorId(id, usuario);

  if (!dadosDia.status || !STATUS_DIA_VALIDOS.includes(dadosDia.status)) {
    throw createHttpError(
      `Status do dia de trabalho inválido. Valores aceitos: ${STATUS_DIA_VALIDOS.join(', ')}.`,
      400
    );
  }

  let dataDia = new Date();
  if (dadosDia.data) {
    dataDia = new Date(dadosDia.data);
    if (isNaN(dataDia.getTime())) {
      throw createHttpError('Data do dia de trabalho inválida.', 400);
    }
  }

  let novoStatusServico = null;
  if (dadosDia.atualizarStatusServico) {
    if (!STATUS_SERVICO_VALIDOS.includes(dadosDia.atualizarStatusServico)) {
      throw createHttpError(
        `Status de serviço inválido. Valores aceitos: ${STATUS_SERVICO_VALIDOS.join(', ')}.`,
        400
      );
    }
    novoStatusServico = dadosDia.atualizarStatusServico;
  } else {
    const diasAtualizados = [...(servico.diasTrabalho || []), { status: dadosDia.status }];
    novoStatusServico = calcularStatusPorDias(diasAtualizados, servico.status);
  }

  return servicoModel.adicionarDiaTrabalho(
    id,
    {
      data: dataDia,
      status: dadosDia.status,
      observacao: dadosDia.observacao || '',
      registradoPor: usuario.id
    },
    novoStatusServico
  );
}

/**
 * Atualiza (finaliza ou reagenda) um dia de trabalho específico do serviço e recalcula o status geral.
 */
async function atualizarDiaTrabalho(id, diaId, dadosDia, usuario) {
  if (!ObjectId.isValid(diaId)) {
    throw createHttpError('ID do dia de trabalho inválido.', 400);
  }

  const servico = await buscarPorId(id, usuario);
  const diasAtuais = servico.diasTrabalho || [];
  const indiceDia = diasAtuais.findIndex((dia) => dia._id.toString() === diaId);

  if (indiceDia === -1) {
    throw createHttpError('Dia de trabalho não encontrado neste serviço.', 404);
  }

  const camposDia = {};

  if (dadosDia.data !== undefined) {
    const novaData = new Date(dadosDia.data);
    if (isNaN(novaData.getTime())) {
      throw createHttpError('Data do dia de trabalho inválida.', 400);
    }
    camposDia.data = novaData;
  }

  if (dadosDia.status !== undefined) {
    if (!STATUS_DIA_VALIDOS.includes(dadosDia.status)) {
      throw createHttpError(
        `Status do dia de trabalho inválido. Valores aceitos: ${STATUS_DIA_VALIDOS.join(', ')}.`,
        400
      );
    }
    camposDia.status = dadosDia.status;
  }

  if (dadosDia.observacao !== undefined) {
    camposDia.observacao = String(dadosDia.observacao);
  }

  if (Object.keys(camposDia).length === 0) {
    throw createHttpError('Informe ao menos um campo para atualizar (data, status ou observacao).', 400);
  }

  let novoStatusServico = null;
  if (dadosDia.atualizarStatusServico) {
    if (!STATUS_SERVICO_VALIDOS.includes(dadosDia.atualizarStatusServico)) {
      throw createHttpError(
        `Status de serviço inválido. Valores aceitos: ${STATUS_SERVICO_VALIDOS.join(', ')}.`,
        400
      );
    }
    novoStatusServico = dadosDia.atualizarStatusServico;
  } else if (camposDia.status !== undefined) {
    const diasSimulados = diasAtuais.map((dia, index) =>
      index === indiceDia ? { ...dia, status: camposDia.status } : dia
    );
    novoStatusServico = calcularStatusPorDias(diasSimulados, servico.status);
  }

  return servicoModel.atualizarDiaTrabalho(id, diaId, camposDia, novoStatusServico);
}

/**
 * Altera diretamente o status geral do serviço.
 */
async function alterarStatus(id, status) {
  await buscarPorId(id);

  if (!STATUS_SERVICO_VALIDOS.includes(status)) {
    throw createHttpError(`Status de serviço inválido. Valores aceitos: ${STATUS_SERVICO_VALIDOS.join(', ')}.`, 400);
  }

  return servicoModel.alterarStatus(id, status);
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
