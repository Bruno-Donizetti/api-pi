const { ObjectId } = require('mongodb');
const { getDb } = require('../config/database');

const COLLECTION_NAME = 'clientes';

/**
 * Retorna a referência da coleção de clientes.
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
 * Garante índices para busca e ordenação por nome e telefone.
 */
async function ensureIndexes() {
  const collection = getCollection();
  await collection.createIndex({ nome: 1 });
  await collection.createIndex({ telefone: 1 });
}

/**
 * Cria um novo cliente no banco de dados.
 */
async function create(clienteData) {
  const collection = getCollection();
  const now = new Date();

  const doc = {
    nome: clienteData.nome.trim(),
    telefone: clienteData.telefone.trim(),
    endereco: clienteData.endereco.trim(),
    observacoes: clienteData.observacoes ? clienteData.observacoes.trim() : null,
    createdAt: now,
    updatedAt: now
  };

  const result = await collection.insertOne(doc);
  return { _id: result.insertedId, ...doc };
}

/**
 * Lista clientes ordenados por nome, com busca opcional por nome ou telefone.
 */
async function findAll(filters = {}) {
  const collection = getCollection();
  const query = {};

  if (filters.busca) {
    query.$or = [
      { nome: { $regex: filters.busca, $options: 'i' } },
      { telefone: { $regex: filters.busca, $options: 'i' } }
    ];
  }

  return collection.find(query).sort({ nome: 1 }).toArray();
}

/**
 * Busca um cliente pelo ID.
 */
async function findById(id) {
  const collection = getCollection();
  return collection.findOne({ _id: toObjectId(id) });
}

/**
 * Busca múltiplos clientes a partir de uma lista de IDs.
 */
async function findByIds(ids = []) {
  if (!ids.length) return [];
  const collection = getCollection();
  const objectIds = ids.map(toObjectId);
  return collection.find({ _id: { $in: objectIds } }).toArray();
}

/**
 * Atualiza os dados de um cliente existente.
 */
async function update(id, updateData) {
  const collection = getCollection();
  const objectId = toObjectId(id);

  await collection.updateOne(
    { _id: objectId },
    {
      $set: {
        ...updateData,
        updatedAt: new Date()
      }
    }
  );

  return findById(objectId);
}

/**
 * Exclui um cliente pelo ID.
 */
async function remove(id) {
  const collection = getCollection();
  const result = await collection.deleteOne({ _id: toObjectId(id) });
  return result.deletedCount > 0;
}

module.exports = {
  ensureIndexes,
  create,
  findAll,
  findById,
  findByIds,
  update,
  remove
};
