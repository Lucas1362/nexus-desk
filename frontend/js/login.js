const THEME_STORAGE_KEY = 'nexus-desk-theme';

const appFavicon = document.getElementById('app-favicon');
const appAppleIcon = document.getElementById('app-apple-icon');
const brandLogoImg = document.getElementById('brand-logo-img');
const btnThemeToggle = document.getElementById('btn-theme-toggle');

const loginSubtitle = document.getElementById('login-subtitle');
const loginErro = document.getElementById('login-erro');

const loginForm = document.getElementById('login-form');
const inputUsuario = document.getElementById('login-usuario');
const inputSenha = document.getElementById('login-senha');
const btnEntrar = document.getElementById('btn-entrar');

const regForm = document.getElementById('suporte-register-form');
const inputRegNome = document.getElementById('sup-reg-nome');
const inputRegEmail = document.getElementById('sup-reg-email');
const inputRegMatricula = document.getElementById('sup-reg-matricula');
const inputRegSenha = document.getElementById('sup-reg-senha');
const inputRegConfirma = document.getElementById('sup-reg-confirma');
const inputRegCodigo = document.getElementById('sup-reg-codigo');
const btnSupCadastrar = document.getElementById('btn-sup-cadastrar');

const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let themeSwitchTimer = null;

function obterTemaAtual() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function atualizarIconesTema(tema) {
  const iconHref = tema === 'dark' ? '/assets/favicon-dark.png' : '/assets/favicon-light.png';
  if (appFavicon) appFavicon.href = iconHref;
  if (appAppleIcon) appAppleIcon.href = iconHref;
  if (brandLogoImg) brandLogoImg.src = iconHref;
}

function atualizarBotaoTema(tema) {
  const isDark = tema === 'dark';
  if (btnThemeToggle) {
    btnThemeToggle.setAttribute('aria-pressed', String(isDark));
    btnThemeToggle.setAttribute(
      'aria-label',
      isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro'
    );
  }
  atualizarIconesTema(tema);
}

function aplicarTema(novoTema, animar = true) {
  const root = document.documentElement;
  if (animar && !prefersReducedMotion()) {
    root.classList.add('theme-switching');
    clearTimeout(themeSwitchTimer);
    themeSwitchTimer = setTimeout(() => {
      root.classList.remove('theme-switching');
    }, 260);
  }
  root.setAttribute('data-theme', novoTema);
  atualizarBotaoTema(novoTema);
}

function mostrarErro(msg) {
  if (!loginErro) return;
  if (!msg) {
    loginErro.textContent = '';
    loginErro.classList.add('hidden');
    return;
  }
  loginErro.textContent = msg;
  loginErro.classList.remove('hidden');
}

function alternarModo(modo) {
  const isRegister = modo === 'register';
  mostrarErro('');

  document.querySelectorAll('[data-auth-mode]').forEach((tab) => {
    const ativo = tab.dataset.authMode === (isRegister ? 'register' : 'login');
    tab.classList.toggle('is-active', ativo);
    tab.setAttribute('aria-selected', String(ativo));
  });

  loginForm.classList.toggle('hidden', isRegister);
  regForm.classList.toggle('hidden', !isRegister);

  if (loginSubtitle) {
    loginSubtitle.textContent = isRegister
      ? 'Cadastre um novo profissional de TI usando a matrícula e o código de verificação.'
      : 'Entre com suas credenciais para gerenciar os chamados.';
  }

  if (isRegister) inputRegNome.focus();
  else inputUsuario.focus();
}

atualizarBotaoTema(obterTemaAtual());

if (btnThemeToggle) {
  btnThemeToggle.addEventListener('click', () => {
    const proximo = obterTemaAtual() === 'dark' ? 'light' : 'dark';
    aplicarTema(proximo, true);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, proximo);
    } catch (_e) {
      // Ignora
    }
  });
}

document.querySelectorAll('[data-auth-mode]').forEach((tab) => {
  tab.addEventListener('click', () => alternarModo(tab.dataset.authMode));
});

document.querySelectorAll('[data-toggle-target]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.toggleTarget);
    if (!input) return;
    const mostrar = input.type === 'password';
    input.type = mostrar ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(mostrar));
    btn.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha');
    const eyeOpen = btn.querySelector('.eye-open');
    const eyeClosed = btn.querySelector('.eye-closed');
    if (eyeOpen) eyeOpen.classList.toggle('hidden', mostrar);
    if (eyeClosed) eyeClosed.classList.toggle('hidden', !mostrar);
  });
});

if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    mostrarErro('');

    const usuario = inputUsuario.value.trim();
    const senha = inputSenha.value;

    if (!usuario || !senha) {
      mostrarErro('Preencha e-mail/usuário e senha para acessar o painel.');
      if (!usuario) inputUsuario.focus();
      else inputSenha.focus();
      return;
    }

    btnEntrar.disabled = true;
    try {
      const response = await fetch('/api/auth/login/suporte', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, senha }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        mostrarErro(data.erro || 'Credenciais inválidas.');
        inputSenha.select();
        return;
      }
      window.location.replace('/suporte');
    } catch (_err) {
      mostrarErro('Não foi possível conectar ao servidor. Tente novamente.');
    } finally {
      btnEntrar.disabled = false;
    }
  });
}

if (regForm) {
  regForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    mostrarErro('');

    const nome = inputRegNome.value.trim();
    const email = inputRegEmail.value.trim();
    const matricula = inputRegMatricula.value.trim();
    const senha = inputRegSenha.value;
    const confirma = inputRegConfirma.value;
    const codigoVerificacao = inputRegCodigo.value.trim();

    if (nome.length < 3) {
      mostrarErro('Informe o nome completo do profissional.');
      inputRegNome.focus();
      return;
    }
    if (!email) {
      mostrarErro('Informe o e-mail corporativo.');
      inputRegEmail.focus();
      return;
    }
    if (matricula.length < 3) {
      mostrarErro('Informe a matrícula funcional.');
      inputRegMatricula.focus();
      return;
    }
    if (senha.length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
      mostrarErro('A senha deve ter pelo menos 8 caracteres com letras e números.');
      inputRegSenha.focus();
      return;
    }
    if (senha !== confirma) {
      mostrarErro('As senhas informadas não conferem.');
      inputRegConfirma.focus();
      return;
    }
    if (!codigoVerificacao) {
      mostrarErro('Informe o código de autorização da equipe TI.');
      inputRegCodigo.focus();
      return;
    }

    btnSupCadastrar.disabled = true;
    try {
      const response = await fetch('/api/auth/register/suporte', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, email, matricula, senha, codigoVerificacao }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        mostrarErro(data.erro || 'Não foi possível concluir o cadastro.');
        if (response.status === 403) inputRegCodigo.select();
        return;
      }
      window.location.replace('/suporte');
    } catch (_err) {
      mostrarErro('Não foi possível conectar ao servidor.');
    } finally {
      btnSupCadastrar.disabled = false;
    }
  });
}
