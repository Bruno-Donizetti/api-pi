const servicoModel = require('../models/servicoModel');
const clienteModel = require('../models/clienteModel');
const funcionarioModel = require('../models/funcionarioModel');

const VISOES_VALIDAS = ['dia', 'semana', 'mes'];
const STATUS_SERVICO_VALIDOS = ['agendado', 'em_andamento', 'concluido', 'cancelado'];

/**
 * Cria um erro HTTP padronizado para a camada de serviço.
 */
function createHttpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/**
 * Faz o parse de uma data (YYYY-MM-DD ou ISO 8601) retornando Date válida em UTC.
 */
function parseDataReferencia(dataStr) {
  if (!dataStr) {
    const agora = new Date();
    return new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate()));
  }

  const parsed = new Date(dataStr);
  if (isNaN(parsed.getTime())) {
    throw createHttpError('Data de referência inválida.', 400);
  }
  return parsed;
}

/**
 * Calcula início e fim do intervalo da agenda conforme a visão (dia, semana, mes) ou datas customizadas.
 */
function calcularIntervalo(filtros = {}) {
  if (filtros.dataDe || filtros.dataAte) {
    if (!filtros.dataDe || !filtros.dataAte) {
      throw createHttpError('Informe tanto "dataDe" quanto "dataAte" para intervalo customizado.', 400);
    }

    const inicio = new Date(filtros.dataDe);
    const fim = new Date(filtros.dataAte);

    if (isNaN(inicio.getTime()) || isNaN(fim.getTime())) {
      throw createHttpError('Datas de intervalo inválidas.', 400);
    }

    if (fim < inicio) {
      throw createHttpError('A data final ("dataAte") não pode ser anterior à data inicial ("dataDe").', 400);
    }

    return { visao: 'customizado', inicio, fim };
  }

  const visao = filtros.visao || 'semana';
  if (!VISOES_VALIDAS.includes(visao)) {
    throw createHttpError(`Visão inválida. Valores aceitos: ${VISOES_VALIDAS.join(', ')}.`, 400);
  }

  const ref = parseDataReferencia(filtros.data);
  const ano = ref.getUTCFullYear();
  const mes = ref.getUTCMonth();
  const dia = ref.getUTCDate();

  if (visao === 'dia') {
    return {
      visao,
      inicio: new Date(Date.UTC(ano, mes, dia, 0, 0, 0, 0)),
      fim: new Date(Date.UTC(ano, mes, dia, 23, 59, 59, 999))
    };
  }

  if (visao === 'semana') {
    const diaSemana = ref.getUTCDay(); // 0 = Domingo ... 6 = Sábado
    const inicio = new Date(Date.UTC(ano, mes, dia - diaSemana, 0, 0, 0, 0));
    const fim = new Date(Date.UTC(ano, mes, dia - diaSemana + 6, 23, 59, 59, 999));
    return { visao, inicio, fim };
  }

  // Visão mensal
  const inicio = new Date(Date.UTC(ano, mes, 1, 0, 0, 0, 0));
  const fim = new Date(Date.UTC(ano, mes + 1, 0, 23, 59, 59, 999));
  return { visao, inicio, fim };
}

/**
 * Carrega em lote os clientes e funcionários referenciados nos serviços para evitar N+1 queries.
 */
async function carregarMapasRelacionados(servicos) {
  const clienteIdsSet = new Set();
  const funcionarioIdsSet = new Set();

  for (const s of servicos) {
    if (s.clienteId) clienteIdsSet.add(s.clienteId.toString());
    for (const fId of s.funcionariosID || []) {
      funcionarioIdsSet.add(fId.toString());
    }
  }

  const [clientes, funcionarios] = await Promise.all([
    clienteModel.findByIds([...clienteIdsSet]),
    funcionarioModel.findByIds([...funcionarioIdsSet])
  ]);

  const clientesMap = new Map(clientes.map((c) => [c._id.toString(), c]));
  const funcionariosMap = new Map(funcionarios.map((f) => [f._id.toString(), f]));

  return { clientesMap, funcionariosMap };
}

/**
 * Constrói um item padronizado de compromisso para agenda/calendário.
 */
function montarCompromisso(servico, dia, cliente, equipe) {
  return {
    eventoId: dia ? `${servico._id}_${dia._id}` : `${servico._id}`,
    servicoId: servico._id,
    diaId: dia ? dia._id : null,
    data: dia ? dia.data : servico.dataInicio,
    dataFim: dia ? null : servico.dataFim || null,
    titulo: servico.titulo,
    descricao: servico.descricao,
    tipoMovel: servico.tipoMovel || null,
    endereco: servico.endereco || (cliente ? cliente.endereco : null),
    statusServico: servico.status,
    statusDia: dia ? dia.status : null,
    observacaoDia: dia ? dia.observacao || '' : '',
    valor: servico.valor,
    cliente: cliente
      ? { id: cliente._id, nome: cliente.nome, telefone: cliente.telefone }
      : null,
    equipe
  };
}

/**
 * Expande os serviços e seus diasTrabalho em uma lista cronológica de compromissos dentro do intervalo.
 */
function expandirCompromissos(servicos, inicio, fim, clientesMap, funcionariosMap, apenasPendentes = false) {
  const compromissos = [];

  for (const servico of servicos) {
    const cliente = servico.clienteId ? clientesMap.get(servico.clienteId.toString()) || null : null;
    const equipe = (servico.funcionariosID || [])
      .map((fId) => funcionariosMap.get(fId.toString()))
      .filter(Boolean)
      .map((f) => ({ id: f._id, nome: f.nome, telefone: f.telefone }));

    if (servico.diasTrabalho && servico.diasTrabalho.length > 0) {
      for (const dia of servico.diasTrabalho) {
        const dataDia = new Date(dia.data);
        const dentroPeriodo = dataDia >= inicio && (!fim || dataDia <= fim);

        if (!dentroPeriodo) continue;
        if (apenasPendentes && (dia.status === 'concluido' || dia.status === 'cancelado')) continue;

        compromissos.push(montarCompromisso(servico, dia, cliente, equipe));
      }
    } else {
      const dataInicio = new Date(servico.dataInicio);
      const dentroPeriodo = dataInicio >= inicio && (!fim || dataInicio <= fim);

      if (dentroPeriodo) {
        compromissos.push(montarCompromisso(servico, null, cliente, equipe));
      }
    }
  }

  return compromissos.sort((a, b) => new Date(a.data) - new Date(b.data));
}

/**
 * Resolve o filtro de funcionário caso o usuário logado tenha perfil 'employee'.
 */
async function resolverFiltroFuncionario(usuario) {
  if (!usuario || usuario.role !== 'employee') {
    return { semVinculo: false, funcionarioId: null };
  }

  const funcionario = await funcionarioModel.findByUsuarioId(usuario.id);
  if (!funcionario) {
    return { semVinculo: true, funcionarioId: null };
  }

  return { semVinculo: false, funcionarioId: funcionario._id };
}

/**
 * Consulta a agenda por dia, semana, mês ou intervalo customizado (RF11, RF12).
 */
async function consultarAgenda(filtros = {}, usuario = null) {
  const { visao, inicio, fim } = calcularIntervalo(filtros);

  if (filtros.status && !STATUS_SERVICO_VALIDOS.includes(filtros.status)) {
    throw createHttpError(`Status inválido. Valores aceitos: ${STATUS_SERVICO_VALIDOS.join(', ')}.`, 400);
  }

  const { semVinculo, funcionarioId } = await resolverFiltroFuncionario(usuario);
  if (semVinculo) {
    return { visao, periodo: { inicio, fim }, total: 0, compromissos: [] };
  }

  const queryFilters = {};
  if (filtros.status) {
    queryFilters.status = filtros.status;
  } else if (filtros.incluirCancelados !== 'true') {
    queryFilters.excluirStatus = ['cancelado'];
  }

  if (funcionarioId) {
    queryFilters.funcionarioId = funcionarioId;
  }

  const servicos = await servicoModel.findByPeriodo(inicio, fim, queryFilters);
  const { clientesMap, funcionariosMap } = await carregarMapasRelacionados(servicos);
  const compromissos = expandirCompromissos(servicos, inicio, fim, clientesMap, funcionariosMap);

  return {
    visao,
    periodo: { inicio, fim },
    total: compromissos.length,
    compromissos
  };
}

/**
 * Lista os próximos compromissos pendentes em ordem cronológica (RF13).
 */
async function listarProximos(filtros = {}, usuario = null) {
  const dataReferencia = filtros.aPartirDe ? new Date(filtros.aPartirDe) : new Date();
  if (isNaN(dataReferencia.getTime())) {
    throw createHttpError('Data de referência ("aPartirDe") inválida.', 400);
  }

  const limite = Math.min(Math.max(parseInt(filtros.limite, 10) || 10, 1), 100);

  const { semVinculo, funcionarioId } = await resolverFiltroFuncionario(usuario);
  if (semVinculo) {
    return { total: 0, compromissos: [] };
  }

  const queryFilters = {
    excluirStatus: ['concluido', 'cancelado']
  };

  if (funcionarioId) {
    queryFilters.funcionarioId = funcionarioId;
  }

  const servicos = await servicoModel.findByPeriodo(dataReferencia, null, queryFilters);
  const { clientesMap, funcionariosMap } = await carregarMapasRelacionados(servicos);
  const compromissos = expandirCompromissos(
    servicos,
    dataReferencia,
    null,
    clientesMap,
    funcionariosMap,
    true
  ).slice(0, limite);

  return {
    total: compromissos.length,
    compromissos
  };
}

module.exports = {
  consultarAgenda,
  listarProximos
};
