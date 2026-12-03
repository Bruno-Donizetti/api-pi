require('dotenv').config();

const app = require('./app');
const { connectToDatabase, closeDatabase } = require('./config/database');
const userModel = require('./models/userModel');
const funcionarioModel = require('./models/funcionarioModel');
const servicoModel = require('./models/servicoModel');
const clienteModel = require('./models/clienteModel');
const { seedAdmin } = require('./seeds/adminSeed');

const PORT = process.env.PORT || 3000;

async function bootstrap() {
  try {
    // 1. Conecta ao banco de dados
    await connectToDatabase();

    // 2. Garante a existência de índices únicos e de consultas
    await userModel.ensureIndexes();
    await funcionarioModel.ensureIndexes();
    await servicoModel.ensureIndexes();
    await clienteModel.ensureIndexes();

    // 3. Executa a seed do administrador base se ainda não existir
    await seedAdmin();

    // 4. Inicia o servidor HTTP
    const server = app.listen(PORT, () => {
      console.log(`🚀 Servidor rodando na porta ${PORT}`);
      console.log(`👉 Health check: http://localhost:${PORT}/api/health`);
    });

    // Tratamento de encerramento gracioso (SIGINT / SIGTERM)
    const gracefulShutdown = async (signal) => {
      console.log(`\n🛑 Sinal ${signal} recebido. Encerrando servidor...`);
      server.close(async () => {
        await closeDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

  } catch (error) {
    console.error('❌ Falha crítica ao inicializar a aplicação:', error);
    process.exit(1);
  }
}

bootstrap();
