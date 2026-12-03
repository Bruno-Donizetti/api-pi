const agendaService = require('../services/agendaService');

/**
 * Controller responsável pelas consultas de agenda e próximos compromissos.
 */
async function consultarAgenda(req, res, next) {
  try {
    const resultado = await agendaService.consultarAgenda(req.query, req.user);
    return res.status(200).json({
      success: true,
      data: resultado
    });
  } catch (error) {
    next(error);
  }
}

async function listarProximos(req, res, next) {
  try {
    const resultado = await agendaService.listarProximos(req.query, req.user);
    return res.status(200).json({
      success: true,
      data: resultado
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  consultarAgenda,
  listarProximos
};
