const { ObjectId } = require('mongodb');
const clienteModel = require('../models/clienteModel');
const servicoModel = require('../models/servicoModel');

/**
 * Cria um erro HTTP padronizado para a camada de serviço.
 */
function createHttpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/**
 * Valida que um campo textual obrigatório foi informado e não está vazio.
 */
function requireNonEmptyString(value, fieldLabel) {
  if (!value || typeof value !== 'string' || value.trim().length === 0) {
    throw createHttpError(`O ${fieldLabel} do cliente é obrigatório.`, 400);
  }
  return value.trim();
}

/**
 * Cadastra um novo cliente.
 */
async function cadastrar(dados) {
  const nome = requireNonEmptyString(dados.nome, 'nome');
  const telefone = requireNonEmptyString(dados.telefone, 'telefone/WhatsApp');
  const endereco = requireNonEmptyString(dados.endereco, 'endereço');

  return clienteModel.create({
    nome,
    telefone,
    endereco,
    observacoes: dados.observacoes || null
  });
}

/**
 * Lista clientes com busca opcional por nome ou telefone.
 */
async function listar(filtros = {}) {
  const parsedFilters = {};

  if (filtros.busca) {
    parsedFilters.busca = String(filtros.busca).trim();
  }

  return clienteModel.findAll(parsedFilters);
}

/**
 * Busca um cliente por ID e retorna também os serviços associados a ele (RF08).
 */
async function buscarPorId(id) {
  if (!ObjectId.isValid(id)) {
    throw createHttpError('ID de cliente inválido.', 400);
  }

  const cliente = await clienteModel.findById(id);
  if (!cliente) {
    throw createHttpError('Cliente não encontrado.', 404);
  }

  const servicos = await servicoModel.findAll({ clienteId: cliente._id });

  return {
    ...cliente,
    servicos
  };
}

/**
 * Atualiza os dados cadastrais de um cliente (RF09).
 */
async function atualizar(id, dados) {
  if (!ObjectId.isValid(id)) {
    throw createHttpError('ID de cliente inválido.', 400);
  }

  const cliente = await clienteModel.findById(id);
  if (!cliente) {
    throw createHttpError('Cliente não encontrado.', 404);
  }

  const camposAtualizacao = {};

  if (dados.nome !== undefined) {
    camposAtualizacao.nome = requireNonEmptyString(dados.nome, 'nome');
  }

  if (dados.telefone !== undefined) {
    camposAtualizacao.telefone = requireNonEmptyString(dados.telefone, 'telefone/WhatsApp');
  }

  if (dados.endereco !== undefined) {
    camposAtualizacao.endereco = requireNonEmptyString(dados.endereco, 'endereço');
  }

  if (dados.observacoes !== undefined) {
    camposAtualizacao.observacoes = dados.observacoes ? String(dados.observacoes).trim() : null;
  }

  if (Object.keys(camposAtualizacao).length === 0) {
    throw createHttpError('Informe ao menos um campo para atualizar.', 400);
  }

  return clienteModel.update(id, camposAtualizacao);
}

/**
 * Exclui um cliente que não possua serviços vinculados.
 */
async function excluir(id) {
  if (!ObjectId.isValid(id)) {
    throw createHttpError('ID de cliente inválido.', 400);
  }

  const cliente = await clienteModel.findById(id);
  if (!cliente) {
    throw createHttpError('Cliente não encontrado.', 404);
  }

  const servicosVinculados = await servicoModel.findAll({ clienteId: id });
  if (servicosVinculados.length > 0) {
    throw createHttpError(
      'Não é possível excluir o cliente porque existem serviços vinculados a ele.',
      409
    );
  }

  await clienteModel.remove(id);
}

module.exports = {
  cadastrar,
  listar,
  buscarPorId,
  atualizar,
  excluir
};
