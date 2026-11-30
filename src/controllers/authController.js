const authService = require('../services/authService');

/**
 * Controller responsável pelas requisições de autenticação.
 */
async function login(req, res, next) {
  try {
    const { username, password } = req.body;
    const authData = await authService.login(username, password);

    return res.status(200).json({
      success: true,
      message: 'Login realizado com sucesso.',
      data: authData
    });
  } catch (error) {
    next(error);
  }
}

async function me(req, res, next) {
  try {
    const userProfile = await authService.getProfile(req.user.id);

    return res.status(200).json({
      success: true,
      data: userProfile
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  login,
  me
};
