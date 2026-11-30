const bcrypt = require('bcrypt');
const userModel = require('../models/userModel');

const SALT_ROUNDS = 10;

/**
 * Verifica a existência de um administrador no banco de dados.
 * Caso não exista, cria o admin base padrão utilizando variáveis de ambiente.
 */
async function seedAdmin() {
  const adminExists = await userModel.hasAdminUser();

  if (adminExists) {
    return;
  }

  const username = process.env.DEFAULT_ADMIN_USERNAME || 'admin';
  const rawPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
  const name = process.env.DEFAULT_ADMIN_NAME || 'Administrador Inicial';

  const hashedPassword = await bcrypt.hash(rawPassword, SALT_ROUNDS);

  await userModel.create({
    username,
    name,
    password: hashedPassword,
    role: 'admin',
    isActive: true
  });

  console.log(`👤 Admin base criado com sucesso: [username: ${username}]`);
}

module.exports = { seedAdmin };
