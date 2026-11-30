/**
 * Middleware para validar se o usuário autenticado possui o papel (role) necessário.
 * Deve ser utilizado sempre após o authMiddleware.
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Usuário não autenticado.'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Acesso negado. Permissão insuficiente para realizar esta operação.'
      });
    }

    next();
  };
}

module.exports = { requireRole };
