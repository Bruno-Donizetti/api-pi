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
 * Garante criação de índices para buscas frequentes por status, data e equipe.
 */
async function ensureIndexes() {
  const collection = getCollection();
  await collection.createIndex({ status: 1 });
  await collection.createIndex({ dataInicio: 1 });
  await collection.createIndex({ funcionariosID: 1 });
}

/**
 * Cria um novo serviço.
 */
async function create(servicoData) {
  const collection = getCollection();
  const now = new Date();

  const doc = {
    titulo: servicoData.titulo.trim(),
    descricao: servicoData.descricao.trim(),
    valor: servicoData.valor !== undefined && servicoData.valor !== null ? Number(servicoData.valor) : 0,
    dataInicio: new Date(servicoData.dataInicio),
    dataFim: servicoData.dataFim ? new Date(servicoData.dataFim) : null,
    status: servicoData.status || 'agendado',
    funcionariosID: (servicoData.funcionariosID || []).map(id => typeof id === 'string' ? new ObjectId(id) : id),
    diasTrabalho: [],
    criadoPor: servicoData.criadoPor ? (typeof servicoData.criadoPor === 'string' ? new ObjectId(servicoData.criadoPor) : servicoData.criadoPor) : null,
    createdAt: now,
    updatedAt: now
  };

  const result = await collection.insertOne(doc);
  return { _id: result.insertedId, ...doc };
}

/**
 * Lista serviços aplicando filtros de status, período e busca textual.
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
      { descricao: { $regex: filters.busca, $options: 'i' } }
    ];
  }

  if (filters.funcionarioId) {
    const funcObjectId = typeof filters.funcionarioId === 'string' ? new ObjectId(filters.funcionarioId) : filters.funcionarioId;
    query.funcionariosID = funcObjectId;
  }

  return collection.find(query).sort({ dataInicio: 1 }).toArray();
}

/**
 * Busca serviço por ID.
 */
async function findById(id) {
  const collection = getCollection();
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;
  return collection.findOne({ _id: objectId });
}

/**
 * Atualiza campos gerais do serviço.
 */
async function update(id, dadosAtualizacao) {
  const collection = getCollection();
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;

  const campos = {
    ...dadosAtualizacao,
    updatedAt: new Date()
  };

  await collection.updateOne({ _id: objectId }, { $set: campos });
  return findById(objectId);
}

/**
 * Reagenda as datas previstas do serviço.
 */
async function reagendar(id, { dataInicio, dataFim }) {
  const collection = getCollection();
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;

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
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;
  const objectIds = funcionariosID.map(fId => typeof fId === 'string' ? new ObjectId(fId) : fId);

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
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;

  const novoDia = {
    _id: new ObjectId(),
    data: diaData.data ? new Date(diaData.data) : new Date(),
    status: diaData.status || 'concluido',
    observacao: diaData.observacao ? diaData.observacao.trim() : '',
    registradoPor: diaData.registradoPor ? (typeof diaData.registradoPor === 'string' ? new ObjectId(diaData.registradoPor) : diaData.registradoPor) : null,
    criadoEm: new Date()
  };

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
 * Altera o status geral do serviço.
 */
async function alterarStatus(id, status) {
  const collection = getCollection();
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;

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

module.exports = {
  ensureIndexes,
  create,
  findAll,
  findById,
  update,
  reagendar,
  alocarFuncionarios,
  adicionarDiaTrabalho,
  alterarStatus
};
