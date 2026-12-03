const { ObjectId } = require('mongodb');
const { getDb } = require('../config/database');

const COLLECTION_NAME = 'funcionarios';

/**
 * Retorna a referência da coleção de funcionários.
 */
function getCollection() {
  return getDb().collection(COLLECTION_NAME);
}

/**
 * Garante índices para consultas eficientes e integridade de CPF esparso.
 */
async function ensureIndexes() {
  const collection = getCollection();
  // Índice para busca textual / ordenação por nome
  await collection.createIndex({ nome: 1 });
  // CPF único apenas quando informado (sparse evita conflitos de nulo)
  await collection.createIndex({ cpf: 1 }, { unique: true, sparse: true });
}

/**
 * Cria um novo funcionário no banco.
 */
async function create(funcionarioData) {
  const collection = getCollection();
  const now = new Date();

  const doc = {
    nome: funcionarioData.nome.trim(),
    cpf: funcionarioData.cpf ? funcionarioData.cpf.trim() : null,
    telefone: funcionarioData.telefone.trim(),
    dadosBancarios: {
      banco: funcionarioData.dadosBancarios?.banco?.trim() || null,
      agencia: funcionarioData.dadosBancarios?.agencia?.trim() || null,
      conta: funcionarioData.dadosBancarios?.conta?.trim() || null,
      chavePix: funcionarioData.dadosBancarios?.chavePix?.trim() || null
    },
    ativo: funcionarioData.ativo !== undefined ? Boolean(funcionarioData.ativo) : true,
    usuarioId: null, // Vinculado posteriormente se for gerado acesso
    createdAt: now,
    updatedAt: now
  };

  const result = await collection.insertOne(doc);
  return { _id: result.insertedId, ...doc };
}

/**
 * Retorna todos os funcionários aplicando filtros opcionais (ativo, busca).
 */
async function findAll(filters = {}) {
  const collection = getCollection();
  const query = {};

  if (filters.ativo !== undefined) {
    query.ativo = filters.ativo;
  }

  if (filters.busca) {
    query.nome = { $regex: filters.busca, $options: 'i' };
  }

  return collection.find(query).sort({ nome: 1 }).toArray();
}

/**
 * Busca um funcionário pelo ID.
 */
async function findById(id) {
  const collection = getCollection();
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;
  return collection.findOne({ _id: objectId });
}

/**
 * Busca funcionário por CPF para validação de duplicidade.
 */
async function findByCpf(cpf) {
  const collection = getCollection();
  return collection.findOne({ cpf });
}

/**
 * Atualiza os dados de contato e bancários de um funcionário.
 */
async function update(id, updateData) {
  const collection = getCollection();
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;

  const fieldsToSet = {
    ...updateData,
    updatedAt: new Date()
  };

  await collection.updateOne({ _id: objectId }, { $set: fieldsToSet });
  return findById(objectId);
}

/**
 * Altera o status ativo (true/false) de um funcionário.
 */
async function setStatus(id, ativo) {
  const collection = getCollection();
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;

  await collection.updateOne(
    { _id: objectId },
    { $set: { ativo: Boolean(ativo), updatedAt: new Date() } }
  );

  return findById(objectId);
}

/**
 * Vincula um ID de usuário da coleção `users` a este funcionário.
 */
async function vincularUsuario(id, usuarioId) {
  const collection = getCollection();
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;
  const userObjectId = typeof usuarioId === 'string' ? new ObjectId(usuarioId) : usuarioId;

  await collection.updateOne(
    { _id: objectId },
    { $set: { usuarioId: userObjectId, updatedAt: new Date() } }
  );

  return findById(objectId);
}

/**
 * Busca funcionário pelo ID do usuário de login vinculado.
 */
async function findByUsuarioId(usuarioId) {
  const collection = getCollection();
  const userObjectId = typeof usuarioId === 'string' ? new ObjectId(usuarioId) : usuarioId;
  return collection.findOne({ usuarioId: userObjectId });
}

/**
 * Busca múltiplos funcionários a partir de uma lista de IDs.
 */
async function findByIds(ids = []) {
  if (!ids.length) return [];
  const collection = getCollection();
  const objectIds = ids.map((id) => (typeof id === 'string' ? new ObjectId(id) : id));
  return collection.find({ _id: { $in: objectIds } }).toArray();
}

module.exports = {
  ensureIndexes,
  create,
  findAll,
  findById,
  findByIds,
  findByCpf,
  findByUsuarioId,
  update,
  setStatus,
  vincularUsuario
};
