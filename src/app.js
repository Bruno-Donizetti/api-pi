const express = require('express');
const corsMiddleware = require('./middlewares/corsMiddleware');
const authRoutes = require('./routes/authRoutes');
const funcionarioRoutes = require('./routes/funcionarioRoutes');
const servicoRoutes = require('./routes/servicoRoutes');
const clienteRoutes = require('./routes/clienteRoutes');
const agendaRoutes = require('./routes/agendaRoutes');

const app = express();

// Middlewares essenciais
app.use(corsMiddleware);
app.use(express.json());

// Rota de Health Check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'API operacional.',
    timestamp: new Date().toISOString()
  });
});

// Rotas da aplicação
app.use('/api/auth', authRoutes);
app.use('/api/funcionarios', funcionarioRoutes);
app.use('/api/servicos', servicoRoutes);
app.use('/api/clientes', clienteRoutes);
app.use('/api/agenda', agendaRoutes);

// Rota não encontrada (404)
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Rota ${req.method} ${req.originalUrl} não encontrada.`
  });
});

// Middleware global de tratamento de erros
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || 500;
  const message = err.message || 'Erro interno do servidor.';

  if (status === 500) {
    console.error('❌ Erro não tratado:', err);
  }

  res.status(status).json({
    success: false,
    message
  });
});

module.exports = app;
