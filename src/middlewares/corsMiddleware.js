/**
 * Middleware para liberação de CORS (Cross-Origin Resource Sharing).
 * Permite que aplicações front-end web acessem a API a partir do navegador.
 */
function corsMiddleware(req, res, next) {
  const configuredOrigins = process.env.CORS_ORIGIN || '*';
  const requestOrigin = req.headers.origin;

  if (configuredOrigins === '*') {
    res.header('Access-Control-Allow-Origin', '*');
  } else {
    const allowedList = configuredOrigins.split(',').map((item) => item.trim());
    if (requestOrigin && allowedList.includes(requestOrigin)) {
      res.header('Access-Control-Allow-Origin', requestOrigin);
      res.header('Vary', 'Origin');
    }
  }

  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  // Responde imediatamente às requisições de verificação prévia (preflight) do navegador
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
}

module.exports = corsMiddleware;
