const THEME_STORAGE_KEY = 'nexus-desk-theme';

const appFavicon = document.getElementById('app-favicon');
const appAppleIcon = document.getElementById('app-apple-icon');
const brandLogoImg = document.getElementById('brand-logo-img');
const btnThemeToggle = document.getElementById('btn-theme-toggle');

const subtitleEl = document.getElementById('portal-auth-subtitle');
const erroEl = document.getElementById('portal-auth-erro');

const loginForm = document.getElementById('cliente-login-form');
const inputLoginEmail = document.getElementById('cli-login-email');
const inputLoginSenha = document.getElementById('cli-login-senha');
const btnCliEntrar = document.getElementById('btn-cli-entrar');

const regForm = document.getElementById('cliente-register-form');
const inputRegNome = document.getElementById('cli-reg-nome');
const inputRegEmail = document.getElementById('cli-reg-email');
const inputRegSetor = document.getElementById('cli-reg-setor');
const inputRegSenha = document.getElementById('cli-reg-senha');
const inputRegConfirma = document.getElementById('cli-reg-confirma');
const btnCliCadastrar = document.getElementById('btn-cli-cadastrar');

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
  if (!erroEl) return;
  if (!msg) {
    erroEl.textContent = '';
    erroEl.classList.add('hidden');
    return;
  }
  erroEl.textContent = msg;
  erroEl.classList.remove('hidden');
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

  if (subtitleEl) {
    subtitleEl.textContent = isRegister
      ? 'Crie sua conta com nome, e-mail e senha para abrir e acompanhar chamados.'
      : 'Entre para abrir e acompanhar seus chamados de TI.';
  }

  if (isRegister) inputRegNome.focus();
  else inputLoginEmail.focus();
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

document.querySelectorAll('#cli-setor-chips .quick-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    inputRegSetor.value = chip.dataset.setor;
    document.querySelectorAll('#cli-setor-chips .quick-chip').forEach((item) => {
      item.classList.toggle('is-selected', item === chip);
    });
  });
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  mostrarErro('');

  const email = inputLoginEmail.value.trim();
  const senha = inputLoginSenha.value;

  if (!email || !senha) {
    mostrarErro('Informe seu e-mail e sua senha.');
    if (!email) inputLoginEmail.focus();
    else inputLoginSenha.focus();
    return;
  }

  btnCliEntrar.disabled = true;
  try {
    const response = await fetch('/api/auth/login/cliente', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      mostrarErro(data.erro || 'E-mail ou senha inválidos.');
      inputLoginSenha.select();
      return;
    }
    window.location.replace('/portal');
  } catch (_err) {
    mostrarErro('Não foi possível conectar ao servidor.');
  } finally {
    btnCliEntrar.disabled = false;
  }
});

regForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  mostrarErro('');

  const nome = inputRegNome.value.trim();
  const email = inputRegEmail.value.trim();
  const setor = inputRegSetor.value.trim();
  const senha = inputRegSenha.value;
  const confirma = inputRegConfirma.value;

  if (nome.length < 2) {
    mostrarErro('Informe seu nome completo.');
    inputRegNome.focus();
    return;
  }
  if (!email) {
    mostrarErro('Informe seu e-mail.');
    inputRegEmail.focus();
    return;
  }
  if (senha.length < 6) {
    mostrarErro('A senha deve ter no mínimo 6 caracteres.');
    inputRegSenha.focus();
    return;
  }
  if (senha !== confirma) {
    mostrarErro('As senhas informadas não conferem.');
    inputRegConfirma.focus();
    return;
  }

  btnCliCadastrar.disabled = true;
  try {
    const response = await fetch('/api/auth/register/cliente', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome, email, setor, senha }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      mostrarErro(data.erro || 'Não foi possível criar a conta.');
      return;
    }
    window.location.replace('/portal');
  } catch (_err) {
    mostrarErro('Não foi possível conectar ao servidor.');
  } finally {
    btnCliCadastrar.disabled = false;
  }
});
