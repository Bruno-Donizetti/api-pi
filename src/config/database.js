const { MongoClient } = require('mongodb');

let client = null;
let db = null;

/**
 * Conecta ao MongoDB utilizando o driver nativo oficial.
 * Mantém uma única instância de conexão (Singleton) para reutilização.
 */
async function connectToDatabase() {
  if (db) return db;

  const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/';
  client = new MongoClient(uri);

  //Adicionar try catch
  await client.connect();
  db = client.db();
  console.log('Conexão com MongoDB estabelecida com sucesso.');

  return db;
}

/**
 * Retorna a instância do banco de dados conectado.
 */
function getDb() {
  if (!db) {
    throw new Error('Banco de dados não inicializado. Chame connectToDatabase primeiro.');
  }
  return db;
}

/**
 * Encerra a conexão com o MongoDB (útil para encerramento gracioso).
 */
async function closeDatabase() {
  if (client) {
    await client.close();
    client = null;
    db = null;
    console.log('🔌 Conexão com MongoDB encerrada.');
  }
}

module.exports = {
  connectToDatabase,
  getDb,
  closeDatabase
};
