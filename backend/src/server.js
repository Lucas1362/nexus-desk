const path = require('path');
const express = require('express');
const cors = require('cors');
const { inicializarBanco } = require('./database/database');
const chamadosRoutes = require('./routes/chamados.routes');

const app = express();
const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.join(__dirname, '../../frontend');

app.use(cors());
app.use(express.json());
app.use(express.static(FRONTEND_DIR));

app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'nexus-desk-api' });
});

app.use('/api/chamados', chamadosRoutes);

app.get('/', (_req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

app.use((_req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

app.use((err, _req, res, _next) => {
  console.error('Erro interno:', err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

inicializarBanco()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Servidor Nexus Desk rodando em http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Falha ao inicializar o banco de dados:', err);
    process.exit(1);
  });
