const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');

const ENV_FILE = path.resolve(__dirname, '../.env');
if (fs.existsSync(ENV_FILE) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(ENV_FILE);
}

const { inicializarBanco, get, run } = require('./database/database');
const chamadosRoutes = require('./routes/chamados.routes');
const portalRoutes = require('./routes/portal.routes');
const authRoutes = require('./routes/auth.routes');
const {
  verificarSessaoSuporte,
  verificarSessaoCliente,
  exigirSuporteApi,
  exigirSuportePagina,
  exigirClienteApi,
  exigirClientePagina,
  garantirUsuarioSuportePadrao,
} = require('./utils/auth');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const FRONTEND_DIR = path.resolve(__dirname, '../../frontend');

if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

// CORS compatível com mesma origem, requisições sem Origin e túneis locais
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json());

// Rotas da API REST
app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'nexus-desk-api' });
});

// Autenticação e cadastro (Cliente + Suporte TI)
app.use('/api/auth', authRoutes);

// API do Portal do Solicitante (exige sessão autenticada de cliente)
app.use('/api/portal', exigirClienteApi, portalRoutes);

// API operacional do Suporte TI (exige sessão autenticada de suporte)
app.use('/api/chamados', exigirSuporteApi, chamadosRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

// ============================================================================
// Separação de Interfaces com Autenticação Independente por Perfil
// ============================================================================

app.get('/', (_req, res) => {
  res.redirect(302, '/portal');
});

// Login / Cadastro do Cliente
app.get(['/portal/login', '/portal/login/'], (req, res) => {
  if (verificarSessaoCliente(req)) {
    return res.redirect(302, '/portal');
  }
  return res.sendFile(path.join(FRONTEND_DIR, 'portal-login.html'));
});

// Área do Cliente (protegida por sessão de cliente)
app.get('/portal', exigirClientePagina, (req, res) => {
  if (req.path === '/portal/') {
    return res.redirect(302, '/portal');
  }
  return res.sendFile(path.join(FRONTEND_DIR, 'portal.html'));
});

// Login / Cadastro verificado de Funcionário do Suporte TI
app.get(['/suporte/login', '/suporte/login/'], (req, res) => {
  if (verificarSessaoSuporte(req)) {
    return res.redirect(302, '/suporte');
  }
  return res.sendFile(path.join(FRONTEND_DIR, 'login.html'));
});

// Área do Suporte TI (protegida por sessão de suporte)
app.get('/suporte', exigirSuportePagina, (req, res) => {
  if (req.path === '/suporte/') {
    return res.redirect(302, '/suporte');
  }
  return res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

// Bloqueia acesso direto aos arquivos estáticos restritos sem a sessão correspondente
app.use((req, res, next) => {
  const reqPath = (req.path || '').toLowerCase();
  if (reqPath === '/index.html') {
    return exigirSuportePagina(req, res, () => res.redirect(302, '/suporte'));
  }
  if (reqPath === '/portal.html') {
    return exigirClientePagina(req, res, () => res.redirect(302, '/portal'));
  }
  if (reqPath === '/login.html') {
    return res.redirect(302, '/suporte/login');
  }
  if (reqPath === '/portal-login.html') {
    return res.redirect(302, '/portal/login');
  }
  if (reqPath === '/js/app.js' || reqPath === '/js/api.js') {
    return exigirSuporteApi(req, res, next);
  }
  if (reqPath === '/js/portal.js') {
    return exigirClienteApi(req, res, next);
  }
  return next();
});

// Arquivos estáticos públicos compartilhados (CSS, assets, theme-init.js, login.js, portal-login.js)
app.use(express.static(FRONTEND_DIR, { index: false }));

app.use((_req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

app.use((err, _req, res, _next) => {
  console.error('Erro interno:', err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

inicializarBanco()
  .then(() => garantirUsuarioSuportePadrao({ get, run }))
  .then(() => {
    app.listen(PORT, HOST, () => {
      const displayHost = HOST === '127.0.0.1' ? 'localhost' : HOST;
      console.log(`Servidor Nexus Desk rodando em http://${displayHost}:${PORT} (bind ${HOST})`);
      console.log(`  Portal do Cliente: http://${displayHost}:${PORT}/portal`);
      console.log(`  Suporte TI:        http://${displayHost}:${PORT}/suporte`);
    });
  })
  .catch((err) => {
    console.error('Falha ao inicializar o banco de dados:', err);
    process.exit(1);
  });
