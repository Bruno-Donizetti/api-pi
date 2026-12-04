const { ObjectId } = require('mongodb');
const { getDb } = require('../config/database');

const COLLECTION_NAME = 'servicos';

/**
 * Retorna a referência da coleção de serviços.
 */
function getCollection() {
  return getDb().collection(COLLECTION_NAME);
}

/**
 * Converte string para ObjectId quando necessário.
 */
function toObjectId(id) {
  return typeof id === 'string' ? new ObjectId(id) : id;
}

/**
 * Constrói o subdocumento padronizado de um dia de trabalho.
 */
function buildDiaTrabalho(diaData, defaultStatus = 'agendado') {
  return {
    _id: new ObjectId(),
    data: diaData.data ? new Date(diaData.data) : new Date(),
    status: diaData.status || defaultStatus,
    observacao: diaData.observacao ? diaData.observacao.trim() : '',
    registradoPor: diaData.registradoPor ? toObjectId(diaData.registradoPor) : null,
    criadoEm: new Date()
  };
}

/**
 * Garante criação de índices para buscas frequentes por status, data e equipe.
 */
async function ensureIndexes() {
  const collection = getCollection();
  await collection.createIndex({ status: 1 });
  await collection.createIndex({ dataInicio: 1 });
  await collection.createIndex({ funcionariosID: 1 });
  await collection.createIndex({ clienteId: 1 });
}

/**
 * Cria um novo serviço.
 */
async function create(servicoData) {
  const collection = getCollection();
  const now = new Date();

  const diasTrabalho = (servicoData.diasTrabalho || []).map((dia) =>
    buildDiaTrabalho(dia, 'agendado')
  );

  const doc = {
    titulo: servicoData.titulo.trim(),
    descricao: servicoData.descricao.trim(),
    tipoMovel: servicoData.tipoMovel ? servicoData.tipoMovel.trim() : null,
    endereco: servicoData.endereco ? servicoData.endereco.trim() : null,
    valor: servicoData.valor !== undefined && servicoData.valor !== null ? Number(servicoData.valor) : 0,
    dataInicio: new Date(servicoData.dataInicio),
    dataFim: servicoData.dataFim ? new Date(servicoData.dataFim) : null,
    status: servicoData.status || 'agendado',
    clienteId: servicoData.clienteId ? toObjectId(servicoData.clienteId) : null,
    funcionariosID: (servicoData.funcionariosID || []).map(toObjectId),
    diasTrabalho,
    criadoPor: servicoData.criadoPor ? toObjectId(servicoData.criadoPor) : null,
    createdAt: now,
    updatedAt: now
  };

  const result = await collection.insertOne(doc);
  return { _id: result.insertedId, ...doc };
}

/**
 * Lista serviços aplicando filtros de status, período, cliente e busca textual.
 */
async function findAll(filters = {}) {
  const collection = getCollection();
  const query = {};

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.dataDe || filters.dataAte) {
    query.dataInicio = {};
    if (filters.dataDe) query.dataInicio.$gte = new Date(filters.dataDe);
    if (filters.dataAte) query.dataInicio.$lte = new Date(filters.dataAte);
  }

  if (filters.busca) {
    query.$or = [
      { titulo: { $regex: filters.busca, $options: 'i' } },
      { descricao: { $regex: filters.busca, $options: 'i' } },
      { tipoMovel: { $regex: filters.busca, $options: 'i' } },
      { endereco: { $regex: filters.busca, $options: 'i' } }
    ];
  }

  if (filters.clienteId) {
    query.clienteId = toObjectId(filters.clienteId);
  }

  if (filters.funcionarioId) {
    query.funcionariosID = toObjectId(filters.funcionarioId);
  }

  return collection.find(query).sort({ dataInicio: 1 }).toArray();
}

/**
 * Busca serviço por ID.
 */
async function findById(id) {
  const collection = getCollection();
  return collection.findOne({ _id: toObjectId(id) });
}

/**
 * Atualiza campos gerais do serviço.
 */
async function update(id, dadosAtualizacao) {
  const collection = getCollection();
  const objectId = toObjectId(id);

  const campos = {
    ...dadosAtualizacao,
    updatedAt: new Date()
  };

  await collection.updateOne({ _id: objectId }, { $set: campos });
  return findById(objectId);
}

/**
 * Exclui um serviço pelo ID.
 */
async function remove(id) {
  const collection = getCollection();
  const result = await collection.deleteOne({ _id: toObjectId(id) });
  return result.deletedCount > 0;
}

/**
 * Reagenda as datas previstas do serviço.
 */
async function reagendar(id, { dataInicio, dataFim }) {
  const collection = getCollection();
  const objectId = toObjectId(id);

  const campos = {
    dataInicio: new Date(dataInicio),
    updatedAt: new Date()
  };

  if (dataFim !== undefined) {
    campos.dataFim = dataFim ? new Date(dataFim) : null;
  }

  await collection.updateOne({ _id: objectId }, { $set: campos });
  return findById(objectId);
}

/**
 * Atualiza o array de funcionários alocados ao serviço.
 */
async function alocarFuncionarios(id, funcionariosID) {
  const collection = getCollection();
  const objectId = toObjectId(id);
  const objectIds = funcionariosID.map(toObjectId);

  await collection.updateOne(
    { _id: objectId },
    {
      $set: {
        funcionariosID: objectIds,
        updatedAt: new Date()
      }
    }
  );

  return findById(objectId);
}

/**
 * Adiciona um apontamento de execução no diário de trabalho do serviço.
 */
async function adicionarDiaTrabalho(id, diaData, novoStatusServico = null) {
  const collection = getCollection();
  const objectId = toObjectId(id);

  const novoDia = buildDiaTrabalho(diaData, 'concluido');

  const updateOperations = {
    $push: { diasTrabalho: novoDia },
    $set: { updatedAt: new Date() }
  };

  if (novoStatusServico) {
    updateOperations.$set.status = novoStatusServico;
  }

  await collection.updateOne({ _id: objectId }, updateOperations);
  return findById(objectId);
}

/**
 * Atualiza data, status ou observação de um dia específico em diasTrabalho.
 */
async function atualizarDiaTrabalho(id, diaId, dadosDia, novoStatusServico = null) {
  const collection = getCollection();
  const objectId = toObjectId(id);
  const diaObjectId = toObjectId(diaId);
  const now = new Date();

  const setFields = {
    'diasTrabalho.$.atualizadoEm': now,
    updatedAt: now
  };

  if (dadosDia.data !== undefined) {
    setFields['diasTrabalho.$.data'] = new Date(dadosDia.data);
  }
  if (dadosDia.status !== undefined) {
    setFields['diasTrabalho.$.status'] = dadosDia.status;
  }
  if (dadosDia.observacao !== undefined) {
    setFields['diasTrabalho.$.observacao'] = dadosDia.observacao.trim();
  }
  if (novoStatusServico) {
    setFields.status = novoStatusServico;
  }

  await collection.updateOne(
    { _id: objectId, 'diasTrabalho._id': diaObjectId },
    { $set: setFields }
  );

  return findById(objectId);
}

/**
 * Altera o status geral do serviço.
 */
async function alterarStatus(id, status) {
  const collection = getCollection();
  const objectId = toObjectId(id);

  await collection.updateOne(
    { _id: objectId },
    {
      $set: {
        status,
        updatedAt: new Date()
      }
    }
  );

  return findById(objectId);
}

/**
 * Busca serviços que tenham dataInicio ou algum dia em diasTrabalho dentro do período informado.
 * Quando `fim` é null, busca todos os serviços a partir de `inicio`.
 */
async function findByPeriodo(inicio, fim = null, filters = {}) {
  const collection = getCollection();
  const rangeCondition = fim ? { $gte: inicio, $lte: fim } : { $gte: inicio };

  const query = {
    $or: [
      { dataInicio: rangeCondition },
      { 'diasTrabalho.data': rangeCondition }
    ]
  };

  if (filters.status) {
    query.status = filters.status;
  } else if (filters.excluirStatus && filters.excluirStatus.length > 0) {
    query.status = { $nin: filters.excluirStatus };
  }

  if (filters.funcionarioId) {
    query.funcionariosID = toObjectId(filters.funcionarioId);
  }

  return collection.find(query).sort({ dataInicio: 1 }).toArray();
}

module.exports = {
  ensureIndexes,
  create,
  findAll,
  findByPeriodo,
  findById,
  update,
  remove,
  reagendar,
  alocarFuncionarios,
  adicionarDiaTrabalho,
  atualizarDiaTrabalho,
  alterarStatus
};
