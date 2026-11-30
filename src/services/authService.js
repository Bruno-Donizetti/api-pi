const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const userModel = require('../models/userModel');

/**
 * Autentica o usuário validando username e senha.
 * Retorna token JWT e informações públicas do usuário.
 */
async function login(username, password) {
  if (!username || !password) {
    const error = new Error('Username e senha são obrigatórios.');
    error.status = 400;
    throw error;
  }

  const user = await userModel.findByUsername(username);

  if (!user) {
    const error = new Error('Credenciais inválidas.');
    error.status = 401;
    throw error;
  }

  if (user.isActive === false) {
    const error = new Error('Usuário inativo. Entre em contato com o administrador.');
    error.status = 403;
    throw error;
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    const error = new Error('Credenciais inválidas.');
    error.status = 401;
    throw error;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET não está configurado nas variáveis de ambiente.');
  }

  const tokenPayload = {
    id: user._id.toString(),
    username: user.username,
    role: user.role
  };

  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  const token = jwt.sign(tokenPayload, secret, { expiresIn });

  return {
    token,
    user: {
      id: user._id,
      username: user.username,
      name: user.name,
      role: user.role
    }
  };
}

/**
 * Retorna os dados do perfil do usuário autenticado a partir do ID.
 */
async function getProfile(userId) {
  const user = await userModel.findById(userId);

  if (!user) {
    const error = new Error('Usuário não encontrado.');
    error.status = 404;
    throw error;
  }

  return {
    id: user._id,
    username: user.username,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt
  };
}

module.exports = {
  login,
  getProfile
};
