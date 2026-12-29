const express = require('express');
const { get, run } = require('../database/database');
const {
  obterConfigAuth,
  hashSenha,
  verificarSenha,
  verificarSessaoSuporte,
  verificarSessaoCliente,
  definirCookieSessao,
  limparCookieSessao,
  verificarLimiteTentativas,
  registrarFalhaTentativa,
  limparFalhasTentativa,
  validarCodigoVerificacaoSuporte,
} = require('../utils/auth');

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatarUsuarioPublico(u) {
  return {
    id: Number(u.id),
    nome: u.nome,
    email: u.email,
    setor: u.setor || '',
    matricula: u.matricula || '',
    perfil: u.perfil,
  };
}

function obterIp(req) {
  return req.ip || req.socket?.remoteAddress || 'desconhecido';
}

// ============================================================================
// Sessão atual por perfil
// ============================================================================

router.get('/me', (req, res) => {
  const sessao = verificarSessaoSuporte(req);
  if (!sessao) {
    return res.status(401).json({ autenticado: false });
  }
  return res.status(200).json({ autenticado: true, usuario: sessao });
});

router.get('/cliente/me', (req, res) => {
  const sessao = verificarSessaoCliente(req);
  if (!sessao) {
    return res.status(401).json({ autenticado: false });
  }
  return res.status(200).json({ autenticado: true, usuario: sessao });
});

// ============================================================================
// Login de Cliente (Portal do Solicitante)
// ============================================================================

router.post('/login/cliente', async (req, res, next) => {
  try {
    const chave = `login-cliente:${obterIp(req)}`;
    const limite = verificarLimiteTentativas(chave);
    if (limite.bloqueado) {
      return res.status(429).json({
        erro: `Muitas tentativas inválidas. Tente novamente em ${limite.restanteSeg}s.`,
      });
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    const senha = String(req.body?.senha || '');

    if (!email || !senha) {
      return res.status(400).json({ erro: 'Informe e-mail e senha para entrar.' });
    }

    const usuario = await get(
      "SELECT * FROM usuarios WHERE email = ? AND perfil = 'cliente'",
      [email]
    );

    if (!usuario || !verificarSenha(senha, usuario.senha_hash)) {
      registrarFalhaTentativa(chave);
      return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
    }

    limparFalhasTentativa(chave);
    const pub = formatarUsuarioPublico(usuario);
    definirCookieSessao(req, res, pub);
    return res.status(200).json({ ok: true, usuario: pub });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// Cadastro de Novo Usuário Cliente (padrão: nome, e-mail, setor, senha)
// ============================================================================

router.post('/register/cliente', async (req, res, next) => {
  try {
    const nome = String(req.body?.nome || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const setor = String(req.body?.setor || '').trim();
    const senha = String(req.body?.senha || '');

    if (nome.length < 2 || nome.length > 80) {
      return res.status(400).json({ erro: 'Informe seu nome completo (mínimo 2 caracteres).' });
    }
    if (!EMAIL_REGEX.test(email) || email.length > 120) {
      return res.status(400).json({ erro: 'Informe um endereço de e-mail válido.' });
    }
    if (setor.length > 60) {
      return res.status(400).json({ erro: 'O setor informado é muito longo.' });
    }
    if (senha.length < 6 || senha.length > 128) {
      return res.status(400).json({ erro: 'A senha deve ter pelo menos 6 caracteres.' });
    }

    const jaExiste = await get('SELECT id FROM usuarios WHERE email = ?', [email]);
    if (jaExiste) {
      return res.status(409).json({ erro: 'Já existe uma conta cadastrada com este e-mail.' });
    }

    const senhaHash = hashSenha(senha);
    const resultado = await run(
      `INSERT INTO usuarios (nome, email, setor, matricula, senha_hash, perfil)
       VALUES (?, ?, ?, '', ?, 'cliente')`,
      [nome, email, setor, senhaHash]
    );

    const novo = await get('SELECT * FROM usuarios WHERE id = ?', [resultado.id]);
    const pub = formatarUsuarioPublico(novo);
    definirCookieSessao(req, res, pub);
    return res.status(201).json({ ok: true, usuario: pub });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// Login de Funcionário do Suporte TI (aceita e-mail ou alias padrão "suporte")
// ============================================================================

async function handleLoginSuporte(req, res, next) {
  try {
    const chave = `login-suporte:${obterIp(req)}`;
    const limite = verificarLimiteTentativas(chave);
    if (limite.bloqueado) {
      return res.status(429).json({
        erro: `Muitas tentativas inválidas. Tente novamente em ${limite.restanteSeg}s.`,
      });
    }

    const identificador = String(req.body?.email || req.body?.usuario || '').trim().toLowerCase();
    const senha = String(req.body?.senha || '');

    if (!identificador || !senha) {
      return res.status(400).json({ erro: 'Informe e-mail (ou usuário) e senha do suporte.' });
    }

    const { suporteUsuarioAlias, suporteEmailPadrao } = obterConfigAuth();
    const emailBusca = identificador === suporteUsuarioAlias ? suporteEmailPadrao : identificador;

    const usuario = await get(
      "SELECT * FROM usuarios WHERE email = ? AND perfil = 'suporte'",
      [emailBusca]
    );

    if (!usuario || !verificarSenha(senha, usuario.senha_hash)) {
      registrarFalhaTentativa(chave);
      return res.status(401).json({ erro: 'Credenciais inválidas para o Suporte TI.' });
    }

    limparFalhasTentativa(chave);
    const pub = formatarUsuarioPublico(usuario);
    definirCookieSessao(req, res, pub);
    return res.status(200).json({ ok: true, usuario: pub });
  } catch (err) {
    return next(err);
  }
}

router.post('/login', handleLoginSuporte);
router.post('/login/suporte', handleLoginSuporte);

// ============================================================================
// Cadastro de Novo Profissional do Suporte TI (verificação adicional obrigatória)
// ============================================================================

router.post('/register/suporte', async (req, res, next) => {
  try {
    const chave = `reg-suporte:${obterIp(req)}`;
    const limite = verificarLimiteTentativas(chave);
    if (limite.bloqueado) {
      return res.status(429).json({
        erro: `Muitas tentativas com código inválido. Aguarde ${limite.restanteSeg}s.`,
      });
    }

    const nome = String(req.body?.nome || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const matricula = String(req.body?.matricula || '').trim().toUpperCase();
    const senha = String(req.body?.senha || '');
    const codigoVerificacao = String(req.body?.codigoVerificacao || '').trim();

    if (nome.length < 3 || nome.length > 80) {
      return res.status(400).json({ erro: 'Informe o nome completo do profissional.' });
    }
    if (!EMAIL_REGEX.test(email) || email.length > 120) {
      return res.status(400).json({ erro: 'Informe um e-mail corporativo válido.' });
    }
    if (matricula.length < 3 || matricula.length > 24) {
      return res.status(400).json({ erro: 'Informe a matrícula funcional (ex.: TI-0042).' });
    }
    if (senha.length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
      return res.status(400).json({
        erro: 'A senha do funcionário deve ter no mínimo 8 caracteres com letras e números.',
      });
    }
    if (!validarCodigoVerificacaoSuporte(codigoVerificacao)) {
      registrarFalhaTentativa(chave);
      return res.status(403).json({
        erro: 'Código de verificação da equipe de TI inválido. Solicite o código ao gestor.',
      });
    }

    const jaExiste = await get('SELECT id FROM usuarios WHERE email = ?', [email]);
    if (jaExiste) {
      return res.status(409).json({ erro: 'Este e-mail já está cadastrado no sistema.' });
    }

    limparFalhasTentativa(chave);
    const senhaHash = hashSenha(senha);
    const resultado = await run(
      `INSERT INTO usuarios (nome, email, setor, matricula, senha_hash, perfil)
       VALUES (?, ?, 'Suporte TI', ?, ?, 'suporte')`,
      [nome, email, matricula, senhaHash]
    );

    const novo = await get('SELECT * FROM usuarios WHERE id = ?', [resultado.id]);
    const pub = formatarUsuarioPublico(novo);
    definirCookieSessao(req, res, pub);
    return res.status(201).json({ ok: true, usuario: pub });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// Logout separado por perfil
// ============================================================================

router.post('/logout', (req, res) => {
  limparCookieSessao(req, res, 'suporte');
  return res.status(200).json({ ok: true });
});

router.post('/logout/suporte', (req, res) => {
  limparCookieSessao(req, res, 'suporte');
  return res.status(200).json({ ok: true });
});

router.post('/logout/cliente', (req, res) => {
  limparCookieSessao(req, res, 'cliente');
  return res.status(200).json({ ok: true });
});

module.exports = router;
