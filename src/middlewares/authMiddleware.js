const jwt = require('jsonwebtoken');

/**
 * Middleware para validar o token JWT enviado no header Authorization.
 * Formato esperado: "Bearer <token>"
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: 'Token de autenticação não fornecido.'
    });
  }

  const parts = authHeader.split(' ');

  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({
      success: false,
      message: 'Formato de token inválido. Utilize o formato "Bearer <token>".'
    });
  }

  const token = parts[1];
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    return res.status(500).json({
      success: false,
      message: 'Erro interno de configuração de autenticação.'
    });
  }

  try {
    const decoded = jwt.verify(token, secret);
    req.user = decoded; // { id, username, role, iat, exp }
    next();
  } catch (err) {
    const isExpired = err.name === 'TokenExpiredError';
    return res.status(401).json({
      success: false,
      message: isExpired ? 'Token expirado. Faça login novamente.' : 'Token inválido.'
    });
  }
}

module.exports = authMiddleware;
