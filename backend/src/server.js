const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');

const ENV_FILE = path.resolve(__dirname, '../.env');
if (fs.existsSync(ENV_FILE) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(ENV_FILE);
}

const { inicializarBanco } = require('./database/database');
const chamadosRoutes = require('./routes/chamados.routes');
const portalRoutes = require('./routes/portal.routes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const FRONTEND_DIR = path.resolve(__dirname, '../../frontend');

if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

function timingSafeCompare(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

// HTTP Basic Auth opcional (ativado somente quando APP_USER e APP_PASS estiverem definidos)
const APP_USER = process.env.APP_USER || '';
const APP_PASS = process.env.APP_PASS || '';
const PUBLIC_PORTAL = process.env.PUBLIC_PORTAL === 'true';

function isRotaPublicaPortal(req) {
  if (!PUBLIC_PORTAL) return false;
  const p = req.path || '';
  if (p === '/portal' || p === '/portal/' || p === '/portal.html') return true;
  if (p.startsWith('/api/portal/')) return true;
  if (
    p === '/css/styles.css' ||
    p === '/css/portal.css' ||
    p === '/js/theme-init.js' ||
    p === '/js/portal.js' ||
    p.startsWith('/assets/')
  ) {
    return true;
  }
  return false;
}

if (APP_USER && APP_PASS) {
  app.use((req, res, next) => {
    if (isRotaPublicaPortal(req)) {
      return next();
    }

    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Basic ')) {
      res.set('WWW-Authenticate', 'Basic realm="Nexus Desk"');
      return res.status(401).send('Autenticação necessária.');
    }

    const encoded = authHeader.slice(6).trim();
    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    const sepIndex = decoded.indexOf(':');
    if (sepIndex === -1) {
      res.set('WWW-Authenticate', 'Basic realm="Nexus Desk"');
      return res.status(401).send('Credenciais inválidas.');
    }

    const user = decoded.slice(0, sepIndex);
    const pass = decoded.slice(sepIndex + 1);
    const userOk = timingSafeCompare(user, APP_USER);
    const passOk = timingSafeCompare(pass, APP_PASS);

    if (!userOk || !passOk) {
      res.set('WWW-Authenticate', 'Basic realm="Nexus Desk"');
      return res.status(401).send('Credenciais inválidas.');
    }

    return next();
  });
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
  })
);

app.use(express.json());

// Rotas da API REST
app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'nexus-desk-api' });
});

app.use('/api/chamados', chamadosRoutes);
app.use('/api/portal', portalRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

// Rota dedicada do Portal do Solicitante (cliente)
app.get(['/portal', '/portal/'], (_req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'portal.html'));
});

// Arquivos estáticos do frontend servidos após /api e antes do handler de erro 500
app.use(express.static(FRONTEND_DIR));

app.use((_req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

app.use((err, _req, res, _next) => {
  console.error('Erro interno:', err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

inicializarBanco()
  .then(() => {
    app.listen(PORT, HOST, () => {
      const displayHost = HOST === '127.0.0.1' ? 'localhost' : HOST;
      console.log(`Servidor Nexus Desk rodando em http://${displayHost}:${PORT} (bind ${HOST})`);
    });
  })
  .catch((err) => {
    console.error('Falha ao inicializar o banco de dados:', err);
    process.exit(1);
  });
