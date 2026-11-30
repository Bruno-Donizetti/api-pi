const bcrypt = require('bcrypt');
const funcionarioModel = require('../models/funcionarioModel');
const userModel = require('../models/userModel');

const SALT_ROUNDS = 10;

/**
 * Limpa formatação de CPF mantendo apenas dígitos numéricos.
 */
function sanitizeDigits(value) {
  if (!value) return null;
  return value.toString().replace(/\D/g, '');
}

/**
 * Cadastra um novo funcionário.
 */
async function cadastrar(dados) {
  if (!dados.nome || dados.nome.trim().length === 0) {
    const error = new Error('O nome do funcionário é obrigatório.');
    error.status = 400;
    throw error;
  }

  if (!dados.telefone || dados.telefone.trim().length === 0) {
    const error = new Error('O telefone de contato é obrigatório.');
    error.status = 400;
    throw error;
  }

  const cleanCpf = sanitizeDigits(dados.cpf);

  if (cleanCpf) {
    const cpfExistente = await funcionarioModel.findByCpf(cleanCpf);
    if (cpfExistente) {
      const error = new Error('Já existe um funcionário cadastrado com este CPF.');
      error.status = 409;
      throw error;
    }
  }

  const funcionarioCriado = await funcionarioModel.create({
    nome: dados.nome,
    cpf: cleanCpf,
    telefone: dados.telefone,
    dadosBancarios: dados.dadosBancarios || {},
    ativo: dados.ativo !== undefined ? dados.ativo : true
  });

  return funcionarioCriado;
}

/**
 * Lista funcionários com filtros opcionais.
 */
async function listar(filtros = {}) {
  const parsedFilters = {};

  if (filtros.ativo !== undefined) {
    parsedFilters.ativo = filtros.ativo === 'true' || filtros.ativo === true;
  }

  if (filtros.busca) {
    parsedFilters.busca = filtros.busca.trim();
  }

  return funcionarioModel.findAll(parsedFilters);
}

/**
 * Busca um funcionário pelo ID, incluindo informações básicas do usuário vinculado se houver.
 */
async function buscarPorId(id) {
  const funcionario = await funcionarioModel.findById(id);

  if (!funcionario) {
    const error = new Error('Funcionário não encontrado.');
    error.status = 404;
    throw error;
  }

  let usuarioVinculado = null;
  if (funcionario.usuarioId) {
    const user = await userModel.findById(funcionario.usuarioId);
    if (user) {
      usuarioVinculado = {
        id: user._id,
        username: user.username,
        role: user.role,
        isActive: user.isActive
      };
    }
  }

  return {
    ...funcionario,
    usuario: usuarioVinculado
  };
}

/**
 * Atualiza os dados cadastrais e bancários de um funcionário.
 */
async function atualizar(id, dados) {
  const funcionario = await funcionarioModel.findById(id);

  if (!funcionario) {
    const error = new Error('Funcionário não encontrado.');
    error.status = 404;
    throw error;
  }

  const cleanCpf = dados.cpf !== undefined ? sanitizeDigits(dados.cpf) : undefined;

  if (cleanCpf && cleanCpf !== funcionario.cpf) {
    const cpfExistente = await funcionarioModel.findByCpf(cleanCpf);
    if (cpfExistente && cpfExistente._id.toString() !== id.toString()) {
      const error = new Error('Este CPF já está em uso por outro funcionário.');
      error.status = 409;
      throw error;
    }
  }

  const camposAtualizacao = {};

  if (dados.nome !== undefined) camposAtualizacao.nome = dados.nome.trim();
  if (dados.telefone !== undefined) camposAtualizacao.telefone = dados.telefone.trim();
  if (cleanCpf !== undefined) camposAtualizacao.cpf = cleanCpf;

  if (dados.dadosBancarios !== undefined) {
    camposAtualizacao.dadosBancarios = {
      banco: dados.dadosBancarios?.banco?.trim() || null,
      agencia: dados.dadosBancarios?.agencia?.trim() || null,
      conta: dados.dadosBancarios?.conta?.trim() || null,
      chavePix: dados.dadosBancarios?.chavePix?.trim() || null
    };
  }

  return funcionarioModel.update(id, camposAtualizacao);
}

/**
 * Altera o status (ativo/inativo) do funcionário.
 * Caso o funcionário tenha usuário de acesso, atualiza o status do login correspondente.
 */
async function alterarStatus(id, ativo) {
  const funcionario = await funcionarioModel.findById(id);

  if (!funcionario) {
    const error = new Error('Funcionário não encontrado.');
    error.status = 404;
    throw error;
  }

  const statusBooleano = Boolean(ativo);
  const funcionarioAtualizado = await funcionarioModel.setStatus(id, statusBooleano);

  // Se possuir conta de usuário no sistema, sincroniza o isActive do login
  if (funcionario.usuarioId) {
    await userModel.updateStatus(funcionario.usuarioId, statusBooleano);
  }

  return funcionarioAtualizado;
}

/**
 * Cria uma credencial de acesso ao sistema (login) para o funcionário.
 */
async function criarAcessoUsuario(funcionarioId, { username, password }) {
  const funcionario = await funcionarioModel.findById(funcionarioId);

  if (!funcionario) {
    const error = new Error('Funcionário não encontrado.');
    error.status = 404;
    throw error;
  }

  if (!funcionario.ativo) {
    const error = new Error('Não é possível criar acesso para um funcionário inativo.');
    error.status = 400;
    throw error;
  }

  if (funcionario.usuarioId) {
    const error = new Error('Este funcionário já possui uma conta de usuário vinculada.');
    error.status = 409;
    throw error;
  }

  if (!username || !password) {
    const error = new Error('Username e senha são obrigatórios para criar o acesso.');
    error.status = 400;
    throw error;
  }

  if (password.length < 6) {
    const error = new Error('A senha deve ter no mínimo 6 caracteres.');
    error.status = 400;
    throw error;
  }

  const usernameExistente = await userModel.findByUsername(username);
  if (usernameExistente) {
    const error = new Error('Este username já está em uso.');
    error.status = 409;
    throw error;
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  const novoUsuario = await userModel.create({
    username,
    name: funcionario.nome,
    password: hashedPassword,
    role: 'employee',
    isActive: true
  });

  await funcionarioModel.vincularUsuario(funcionario._id, novoUsuario._id);

  return {
    funcionarioId: funcionario._id,
    usuario: {
      id: novoUsuario._id,
      username: novoUsuario.username,
      name: novoUsuario.name,
      role: novoUsuario.role
    }
  };
}

module.exports = {
  cadastrar,
  listar,
  buscarPorId,
  atualizar,
  alterarStatus,
  criarAcessoUsuario
};
