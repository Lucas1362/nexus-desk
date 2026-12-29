const crypto = require('crypto');

const COOKIE_SUPORTE = 'nexus_suporte_sid';
const COOKIE_CLIENTE = 'nexus_cliente_sid';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 horas
const MAX_TENTATIVAS = 10;
const JANELA_BLOQUEIO_MS = 15 * 60 * 1000; // 15 minutos

const fallbackSecret = crypto.randomBytes(32).toString('hex');
const tentativasPorChave = new Map();

function obterConfigAuth() {
  const secret = process.env.SESSION_SECRET || fallbackSecret;
  const codigoConviteSuporte = (process.env.SUPPORT_INVITE_CODE || 'NEXUS-TI-2026').trim();
  const suporteUsuarioAlias = (process.env.SUPPORT_USER || process.env.APP_USER || 'suporte')
    .trim()
    .toLowerCase();
  const suporteEmailPadrao = (
    process.env.SUPPORT_EMAIL || `${suporteUsuarioAlias}@nexusdesk.local`
  )
    .trim()
    .toLowerCase();
  const suporteSenhaPadrao = process.env.SUPPORT_PASS || process.env.APP_PASS || 'nexus2026';
  const suporteNomePadrao = (process.env.SUPPORT_NAME || 'Suporte TI').trim();

  return {
    secret,
    codigoConviteSuporte,
    suporteUsuarioAlias,
    suporteEmailPadrao,
    suporteSenhaPadrao,
    suporteNomePadrao,
  };
}

function timingSafeCompare(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashSenha(senha) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivada = crypto.scryptSync(String(senha), salt, 64).toString('hex');
  return `${salt}:${derivada}`;
}

function verificarSenha(senha, armazenado) {
  if (!armazenado || !armazenado.includes(':')) return false;
  const [salt, hashEsperado] = armazenado.split(':');
  if (!salt || !hashEsperado) return false;
  const derivada = crypto.scryptSync(String(senha), salt, 64).toString('hex');
  return timingSafeCompare(derivada, hashEsperado);
}

function assinarPayload(payloadB64, secret) {
  return crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

function criarTokenSessao(usuarioObj) {
  const { secret } = obterConfigAuth();
  const payload = {
    id: Number(usuarioObj.id),
    nome: String(usuarioObj.nome || ''),
    email: String(usuarioObj.email || ''),
    setor: String(usuarioObj.setor || ''),
    matricula: String(usuarioObj.matricula || ''),
    perfil: usuarioObj.perfil,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = assinarPayload(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}

function extrairCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  if (!header) return cookies;
  for (const parte of header.split(';')) {
    const idx = parte.indexOf('=');
    if (idx === -1) continue;
    const nome = parte.slice(0, idx).trim();
    const valor = parte.slice(idx + 1).trim();
    if (nome) {
      try {
        cookies[nome] = decodeURIComponent(valor);
      } catch (_e) {
        cookies[nome] = valor;
      }
    }
  }
  return cookies;
}

function verificarSessaoPorPerfil(req, perfilEsperado) {
  const cookieNome = perfilEsperado === 'suporte' ? COOKIE_SUPORTE : COOKIE_CLIENTE;
  const cookies = extrairCookies(req);
  const token = cookies[cookieNome];
  if (!token || !token.includes('.')) return null;

  const [payloadB64, sigRecebida] = token.split('.');
  if (!payloadB64 || !sigRecebida) return null;

  const { secret } = obterConfigAuth();
  const sigEsperada = assinarPayload(payloadB64, secret);
  if (!timingSafeCompare(sigRecebida, sigEsperada)) return null;

  try {
    const json = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const payload = JSON.parse(json);
    if (!payload || typeof payload.exp !== 'number' || Date.now() >= payload.exp) {
      return null;
    }
    if (payload.perfil !== perfilEsperado || !Number.isInteger(Number(payload.id))) {
      return null;
    }
    return {
      id: Number(payload.id),
      nome: payload.nome,
      email: payload.email,
      setor: payload.setor || '',
      matricula: payload.matricula || '',
      perfil: payload.perfil,
      exp: payload.exp,
    };
  } catch (_e) {
    return null;
  }
}

function verificarSessaoSuporte(req) {
  return verificarSessaoPorPerfil(req, 'suporte');
}

function verificarSessaoCliente(req) {
  return verificarSessaoPorPerfil(req, 'cliente');
}

function isRequisicaoSegura(req) {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https';
}

function anexarSetCookie(res, cookieStr) {
  const atual = res.getHeader('Set-Cookie');
  if (!atual) {
    res.setHeader('Set-Cookie', cookieStr);
  } else if (Array.isArray(atual)) {
    res.setHeader('Set-Cookie', [...atual, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', [atual, cookieStr]);
  }
}

function definirCookieSessao(req, res, usuarioObj) {
  const cookieNome = usuarioObj.perfil === 'suporte' ? COOKIE_SUPORTE : COOKIE_CLIENTE;
  const token = criarTokenSessao(usuarioObj);
  const maxAgeSeg = Math.floor(SESSION_TTL_MS / 1000);
  const partes = [
    `${cookieNome}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeg}`,
  ];
  if (isRequisicaoSegura(req)) {
    partes.push('Secure');
  }
  anexarSetCookie(res, partes.join('; '));
}

function limparCookieSessao(req, res, perfil) {
  const cookieNome = perfil === 'suporte' ? COOKIE_SUPORTE : COOKIE_CLIENTE;
  const partes = [
    `${cookieNome}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isRequisicaoSegura(req)) {
    partes.push('Secure');
  }
  anexarSetCookie(res, partes.join('; '));
}

function exigirSuporteApi(req, res, next) {
  const sessao = verificarSessaoSuporte(req);
  if (!sessao) {
    return res.status(401).json({ erro: 'Autenticação necessária para a equipe de Suporte TI.' });
  }
  req.suporteSessao = sessao;
  return next();
}

function exigirSuportePagina(req, res, next) {
  const sessao = verificarSessaoSuporte(req);
  if (!sessao) {
    return res.redirect(302, '/suporte/login');
  }
  req.suporteSessao = sessao;
  return next();
}

function exigirClienteApi(req, res, next) {
  const sessao = verificarSessaoCliente(req);
  if (!sessao) {
    return res.status(401).json({ erro: 'Faça login no portal para continuar.' });
  }
  req.clienteSessao = sessao;
  return next();
}

function exigirClientePagina(req, res, next) {
  const sessao = verificarSessaoCliente(req);
  if (!sessao) {
    return res.redirect(302, '/portal/login');
  }
  req.clienteSessao = sessao;
  return next();
}

function limparTentativasExpiradas() {
  const agora = Date.now();
  for (const [chave, reg] of tentativasPorChave.entries()) {
    if (agora - reg.inicio > JANELA_BLOQUEIO_MS) {
      tentativasPorChave.delete(chave);
    }
  }
}

function verificarLimiteTentativas(chave) {
  limparTentativasExpiradas();
  const reg = tentativasPorChave.get(chave);
  if (!reg) return { bloqueado: false };
  if (reg.falhas >= MAX_TENTATIVAS) {
    const restanteSeg = Math.max(1, Math.ceil((JANELA_BLOQUEIO_MS - (Date.now() - reg.inicio)) / 1000));
    return { bloqueado: true, restanteSeg };
  }
  return { bloqueado: false };
}

function registrarFalhaTentativa(chave) {
  const agora = Date.now();
  const reg = tentativasPorChave.get(chave);
  if (!reg || agora - reg.inicio > JANELA_BLOQUEIO_MS) {
    tentativasPorChave.set(chave, { falhas: 1, inicio: agora });
  } else {
    reg.falhas += 1;
  }
}

function limparFalhasTentativa(chave) {
  tentativasPorChave.delete(chave);
}

function validarCodigoVerificacaoSuporte(codigoDigitado) {
  const { codigoConviteSuporte } = obterConfigAuth();
  return timingSafeCompare(String(codigoDigitado || '').trim(), codigoConviteSuporte);
}

async function garantirUsuarioSuportePadrao({ get, run }) {
  const existente = await get("SELECT id FROM usuarios WHERE perfil = 'suporte' LIMIT 1");
  if (existente) return;

  const { suporteEmailPadrao, suporteSenhaPadrao, suporteNomePadrao } = obterConfigAuth();
  const senhaHash = hashSenha(suporteSenhaPadrao);
  await run(
    `INSERT INTO usuarios (nome, email, setor, matricula, senha_hash, perfil)
     VALUES (?, ?, 'Suporte TI', 'TI-0001', ?, 'suporte')`,
    [suporteNomePadrao, suporteEmailPadrao, senhaHash]
  );
}

module.exports = {
  COOKIE_SUPORTE,
  COOKIE_CLIENTE,
  obterConfigAuth,
  hashSenha,
  verificarSenha,
  verificarSessaoSuporte,
  verificarSessaoCliente,
  definirCookieSessao,
  limparCookieSessao,
  exigirSuporteApi,
  exigirSuportePagina,
  exigirClienteApi,
  exigirClientePagina,
  verificarLimiteTentativas,
  registrarFalhaTentativa,
  limparFalhasTentativa,
  validarCodigoVerificacaoSuporte,
  garantirUsuarioSuportePadrao,
};
