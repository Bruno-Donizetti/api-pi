const { ObjectId } = require('mongodb');
const { getDb } = require('../config/database');

const COLLECTION_NAME = 'users';

/**
 * Retorna a referência da coleção de usuários.
 */
function getCollection() {
  return getDb().collection(COLLECTION_NAME);
}

/**
 * Garante a criação de índices necessários para a coleção de usuários.
 * O username deve ser único para evitar logins duplicados.
 */
async function ensureIndexes() {
  const collection = getCollection();
  await collection.createIndex({ username: 1 }, { unique: true });
}

/**
 * Busca um usuário pelo username (case-insensitive).
 */
async function findByUsername(username) {
  const collection = getCollection();
  return collection.findOne({ username: username.toLowerCase().trim() });
}

/**
 * Busca um usuário pelo ID.
 */
async function findById(id) {
  const collection = getCollection();
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;
  return collection.findOne({ _id: objectId });
}

/**
 * Cria um novo usuário no banco de dados.
 */
async function create(userData) {
  const collection = getCollection();
  const now = new Date();

  const userToInsert = {
    username: userData.username.toLowerCase().trim(),
    name: userData.name.trim(),
    password: userData.password, // Hash já gerado previamente pelo service
    role: userData.role || 'employee',
    isActive: userData.isActive !== undefined ? userData.isActive : true,
    createdAt: now,
    updatedAt: now
  };

  const result = await collection.insertOne(userToInsert);
  return { _id: result.insertedId, ...userToInsert };
}

/**
 * Verifica se já existe algum usuário com role de admin no banco.
 */
async function hasAdminUser() {
  const collection = getCollection();
  const admin = await collection.findOne({ role: 'admin' });
  return Boolean(admin);
}

/**
 * Atualiza o status de ativação (isActive) de um usuário.
 */
async function updateStatus(id, isActive) {
  const collection = getCollection();
  const objectId = typeof id === 'string' ? new ObjectId(id) : id;
  return collection.updateOne(
    { _id: objectId },
    { $set: { isActive: Boolean(isActive), updatedAt: new Date() } }
  );
}

module.exports = {
  ensureIndexes,
  findByUsername,
  findById,
  create,
  hasAdminUser,
  updateStatus
};
