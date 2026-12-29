const THEME_STORAGE_KEY = 'nexus-desk-theme';
const RECENT_PROTOCOLS_KEY = 'nexus-desk-portal-protocolos';
const PROFILE_STORAGE_KEY = 'nexus-desk-portal-perfil';
const PORTAL_API = '/api/portal';

const LABELS_PRIORIDADE = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
};

const LABELS_URGENCIA_HUMANA = {
  baixa: 'Posso aguardar',
  media: 'Atrapalha minha rotina',
  alta: 'Estou parado',
};

const LABELS_STATUS = {
  aberto: 'Recebido',
  em_andamento: 'Em andamento',
  resolvido: 'Resolvido',
};

const MOTIVOS_POR_CATEGORIA = {
  'Software e Sistemas': [
    'Erro em planilha ou relatório',
    'Sistema lento ou travando',
    'Instalar ou atualizar programa',
    'Outro problema em sistema',
  ],
  'Acesso e Senhas': [
    'Redefinir senha ou desbloquear login',
    'Sem acesso à VPN',
    'Liberar permissão em sistema/pasta',
    'Solicitar novo acesso',
  ],
  'E-mail e Mensageria': [
    'Não consigo enviar ou receber e-mails',
    'Configurar e-mail no computador/celular',
    'Caixa de entrada cheia ou com erro',
    'Criar ou alterar grupo de e-mail',
  ],
  'Infraestrutura e Rede': [
    'Sem conexão com internet ou Wi-Fi',
    'Internet muito lenta',
    'Sem acesso à pasta compartilhada',
    'Outro problema de rede',
  ],
  'Hardware e Equipamentos': [
    'Notebook ou computador com falha',
    'Impressora não imprime',
    'Monitor, mouse ou teclado',
    'Troca ou solicitação de equipamento',
  ],
  'Operações de TI': [
    'Solicitação de teste ou validação',
    'Dúvida operacional de TI',
    'Apoio técnico para reunião/apresentação',
    'Outra demanda de TI',
  ],
};

const portalState = {
  usuario: null,
  tab: 'abrir',
  step: 1,
  categoria: 'Software e Sistemas',
  motivo: MOTIVOS_POR_CATEGORIA['Software e Sistemas'][0],
  prioridade: 'media',
  contextos: new Set(),
  tituloEditadoManual: false,
  ultimoProtocoloCriado: null,
  chamadosExibidos: [],
  ultimaConsulta: '',
  sse: null,
};

const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Elementos DOM
const appFavicon = document.getElementById('app-favicon');
const appAppleIcon = document.getElementById('app-apple-icon');
const brandLogoImg = document.getElementById('brand-logo-img');
const btnThemeToggle = document.getElementById('btn-theme-toggle');
const portalUserChip = document.getElementById('portal-user-chip');
const btnPortalLogout = document.getElementById('btn-portal-logout');
const recentCountPill = document.getElementById('recent-count-pill');

const panelAbrir = document.getElementById('panel-abrir');
const panelAcompanhar = document.getElementById('panel-acompanhar');
const portalForm = document.getElementById('portal-form');
const wizardProgressFill = document.getElementById('wizard-progress-fill');
const motivosGrid = document.getElementById('motivos-grid');
const wizardReview = document.getElementById('wizard-review');

const btnStep1Next = document.getElementById('btn-step1-next');
const btnStep2Prev = document.getElementById('btn-step2-prev');
const btnStep2Next = document.getElementById('btn-step2-next');
const btnStep3Prev = document.getElementById('btn-step3-prev');

const inputNome = document.getElementById('portal-nome');
const inputSetor = document.getElementById('portal-setor');
const inputTitulo = document.getElementById('portal-titulo');
const inputDescricao = document.getElementById('portal-descricao');
const descCounter = document.getElementById('desc-counter');
const btnEnviarPortal = document.getElementById('btn-enviar-portal');

const portalReceipt = document.getElementById('portal-receipt');
const receiptProtocolNum = document.getElementById('receipt-protocol-num');
const receiptSummary = document.getElementById('receipt-summary');
const btnCopiarProtocolo = document.getElementById('btn-copiar-protocolo');
const btnAcompanharRecemCriado = document.getElementById('btn-acompanhar-recem-criado');
const btnNovoProtocolo = document.getElementById('btn-novo-protocolo');

const trackForm = document.getElementById('track-form');
const trackInput = document.getElementById('track-input');
const recentProtocolsWrap = document.getElementById('recent-protocols-wrap');
const recentProtocolsList = document.getElementById('recent-protocols-list');
const btnLimparRecentes = document.getElementById('btn-limpar-recentes');
const trackingResults = document.getElementById('tracking-results');
const portalLivePill = document.getElementById('portal-live-pill');
const portalLiveText = document.getElementById('portal-live-text');
const toastContainer = document.getElementById('toast-container');

/* ==========================================================================
   API do Portal
   ========================================================================== */

async function portalRequest(endpoint, options = {}) {
  const response = await fetch(`${PORTAL_API}${endpoint}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (response.status === 401) {
    window.location.replace('/portal/login');
    throw new Error('Sessão expirada. Faça login novamente.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.erro || `Erro HTTP ${response.status}`);
  }
  return data;
}

async function carregarUsuarioLogado() {
  try {
    const res = await fetch('/api/auth/cliente/me');
    if (res.status === 401) {
      window.location.replace('/portal/login');
      return;
    }
    const data = await res.json();
    if (!data?.usuario) return;
    portalState.usuario = data.usuario;

    if (portalUserChip) {
      const primeiroNome = String(data.usuario.nome || '').split(' ')[0];
      portalUserChip.textContent = primeiroNome || data.usuario.email;
      portalUserChip.title = `${data.usuario.nome} (${data.usuario.email})`;
      portalUserChip.classList.remove('hidden');
    }

    if (inputNome && data.usuario.nome) {
      inputNome.value = data.usuario.nome;
    }
    if (inputSetor && data.usuario.setor) {
      inputSetor.value = data.usuario.setor;
      sincronizarChipSetor(data.usuario.setor);
    }

    // Carrega contagem inicial dos chamados do usuário
    const meus = await portalRequest('/meus-chamados').catch(() => []);
    if (Array.isArray(meus)) {
      portalState.chamadosExibidos = meus;
      if (recentCountPill) {
        recentCountPill.textContent = String(meus.length);
        recentCountPill.classList.toggle('hidden', meus.length === 0);
      }
    }
  } catch (_err) {
    // Falha transitória de rede
  }
}

/* ==========================================================================
   Toasts e Utilitários
   ========================================================================== */

function mostrarToast(mensagem, tipo = 'success') {
  if (!toastContainer) return;
  const toast = document.createElement('div');
  toast.className = `toast ${tipo === 'error' ? 'toast-error' : ''}`;
  toast.setAttribute('role', 'status');
  toast.textContent = mensagem;
  toastContainer.appendChild(toast);

  const duracao = tipo === 'error' ? 4000 : 2800;
  setTimeout(() => {
    toast.classList.add('toast-leaving');
    setTimeout(() => toast.remove(), 240);
  }, duracao);
}

function formatarDataHora(isoString) {
  if (!isoString) return '—';
  const normalizada = isoString.includes('T') ? isoString : `${isoString.replace(' ', 'T')}Z`;
  const data = new Date(normalizada);
  if (Number.isNaN(data.getTime())) return isoString;
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function criarSvgCheck() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const poly = document.createElementNS(ns, 'polyline');
  poly.setAttribute('points', '20 6 9 17 4 12');
  svg.appendChild(poly);
  return svg;
}

/* ==========================================================================
   Tema Light Glass / Dark Glass
   ========================================================================== */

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

function configurarTema() {
  atualizarBotaoTema(obterTemaAtual());
  if (!btnThemeToggle) return;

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

function configurarSpotlight() {
  if (prefersReducedMotion()) return;
  document.querySelectorAll('.portal-card').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      card.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
  });
}

/* ==========================================================================
   Perfil Salvo Localmente & Protocolos Recentes
   ========================================================================== */

function carregarPerfilSalvo() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return;
    const perfil = JSON.parse(raw);
    if (perfil?.nome && inputNome) inputNome.value = String(perfil.nome).slice(0, 70);
    if (perfil?.setor && inputSetor) {
      inputSetor.value = String(perfil.setor).slice(0, 45);
      sincronizarChipSetor(inputSetor.value);
    }
  } catch (_e) {
    // Ignora
  }
}

function salvarPerfilLocal(nome, setor) {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ nome, setor }));
  } catch (_e) {
    // Ignora
  }
}

function carregarProtocolosRecentes() {
  try {
    const raw = localStorage.getItem(RECENT_PROTOCOLS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && Number.isInteger(Number(item.id))).slice(0, 8);
  } catch (_e) {
    return [];
  }
}

function salvarProtocoloRecente(chamado) {
  const lista = carregarProtocolosRecentes().filter((item) => Number(item.id) !== Number(chamado.id));
  lista.unshift({
    id: Number(chamado.id),
    titulo: String(chamado.titulo || '').slice(0, 42),
  });
  try {
    localStorage.setItem(RECENT_PROTOCOLS_KEY, JSON.stringify(lista.slice(0, 8)));
  } catch (_e) {
    // Ignora
  }
  renderizarProtocolosRecentes();
}

function renderizarProtocolosRecentes() {
  const lista = carregarProtocolosRecentes();
  if (recentCountPill) {
    recentCountPill.textContent = String(lista.length);
    recentCountPill.classList.toggle('hidden', lista.length === 0);
  }
  if (!recentProtocolsWrap || !recentProtocolsList) return;

  recentProtocolsList.replaceChildren();
  recentProtocolsWrap.classList.toggle('hidden', lista.length === 0);

  lista.forEach((item) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'recent-chip';

    const idSpan = document.createElement('span');
    idSpan.className = 'recent-chip-id';
    idSpan.textContent = `#${item.id}`;

    const titleSpan = document.createElement('span');
    titleSpan.textContent = item.titulo || 'Protocolo';

    chip.append(idSpan, titleSpan);
    chip.addEventListener('click', () => {
      trackInput.value = `#${item.id}`;
      executarConsulta(`#${item.id}`);
    });
    recentProtocolsList.appendChild(chip);
  });
}

/* ==========================================================================
   Fluxo Progressivo em 3 Passos (Simples e Detalhado)
   ========================================================================== */

function aplicarSugestaoTitulo() {
  if (portalState.tituloEditadoManual) return;
  if (!portalState.motivo) return;
  const ehGenerico = portalState.motivo.toLowerCase().startsWith('outro') || portalState.motivo.toLowerCase().startsWith('outra');
  if (ehGenerico) {
    inputTitulo.value = '';
    inputTitulo.placeholder = `Descreva brevemente seu pedido em ${portalState.categoria}`;
  } else {
    inputTitulo.value = portalState.motivo;
  }
}

function renderizarMotivosCategoria(categoria) {
  if (!motivosGrid) return;
  const opcoes = MOTIVOS_POR_CATEGORIA[categoria] || MOTIVOS_POR_CATEGORIA['Operações de TI'];
  if (!opcoes.includes(portalState.motivo)) {
    portalState.motivo = opcoes[0];
  }

  motivosGrid.replaceChildren();
  opcoes.forEach((motivo) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const selecionado = motivo === portalState.motivo;
    btn.className = selecionado ? 'choice-chip is-selected' : 'choice-chip';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(selecionado));
    btn.textContent = motivo;

    btn.addEventListener('click', () => {
      portalState.motivo = motivo;
      portalState.tituloEditadoManual = false;
      aplicarSugestaoTitulo();
      renderizarMotivosCategoria(categoria);
    });
    motivosGrid.appendChild(btn);
  });

  aplicarSugestaoTitulo();
}

function sincronizarChipSetor(valor) {
  const limpo = String(valor || '').trim().toLowerCase();
  document.querySelectorAll('#setores-chips .choice-chip').forEach((chip) => {
    const ativo = chip.dataset.setor.toLowerCase() === limpo;
    chip.classList.toggle('is-selected', ativo);
  });
}

function montarDescricaoEstruturada() {
  const textoLivre = inputDescricao.value.trim();
  const partes = [];
  if (portalState.motivo) {
    partes.push(`Motivo selecionado: ${portalState.motivo}`);
  }
  if (portalState.contextos.size > 0) {
    partes.push(`Contexto rápido: ${Array.from(portalState.contextos).join(' • ')}`);
  }
  if (partes.length === 0) return textoLivre;
  return `${partes.join('\n')}\n\n${textoLivre}`;
}

function renderizarRevisaoPasso3() {
  if (!wizardReview) return;
  wizardReview.replaceChildren();

  const head = document.createElement('div');
  head.className = 'review-head';

  const lbl = document.createElement('span');
  lbl.className = 'review-label';
  lbl.textContent = 'Resumo do seu pedido';

  const tags = document.createElement('div');
  tags.className = 'review-tags';

  const tagCat = document.createElement('span');
  tagCat.className = 'review-tag';
  tagCat.textContent = portalState.categoria;

  const tagPrio = document.createElement('span');
  tagPrio.className = `badge badge-priority-${portalState.prioridade}`;
  tagPrio.textContent = LABELS_URGENCIA_HUMANA[portalState.prioridade] || LABELS_PRIORIDADE[portalState.prioridade];

  tags.append(tagCat, tagPrio);
  head.append(lbl, tags);

  const title = document.createElement('p');
  title.className = 'review-title';
  title.textContent = inputTitulo.value.trim() || portalState.motivo;

  const desc = document.createElement('p');
  desc.className = 'review-desc';
  const extras = portalState.contextos.size > 0 ? `[${Array.from(portalState.contextos).join(' • ')}] ` : '';
  desc.textContent = `${extras}${inputDescricao.value.trim()}`;

  wizardReview.append(head, title, desc);
}

function validarPasso2() {
  const titulo = inputTitulo.value.trim();
  const descricao = inputDescricao.value.trim();
  if (!titulo) {
    mostrarToast('Escreva um resumo curto do problema para continuar.', 'error');
    inputTitulo.focus();
    return false;
  }
  if (!descricao) {
    mostrarToast('Adicione uma breve descrição do que aconteceu.', 'error');
    inputDescricao.focus();
    return false;
  }
  return true;
}

function irParaPasso(novoPasso) {
  const destino = Math.max(1, Math.min(3, Number(novoPasso)));

  if (destino === 3 && portalState.step < 3 && !validarPasso2()) {
    if (portalState.step === 1) {
      portalState.step = 2;
      atualizarVisualWizard();
    }
    return;
  }

  portalState.step = destino;
  if (destino === 3) {
    renderizarRevisaoPasso3();
  }
  atualizarVisualWizard();
}

function atualizarVisualWizard() {
  const passo = portalState.step;
  if (wizardProgressFill) {
    wizardProgressFill.style.width = `${(passo / 3) * 100}%`;
  }

  document.querySelectorAll('.wizard-pane').forEach((pane) => {
    const pNum = Number(pane.dataset.step);
    pane.classList.toggle('hidden', pNum !== passo);
  });

  document.querySelectorAll('.wizard-step-tab').forEach((tab) => {
    const tNum = Number(tab.dataset.gotoStep);
    tab.classList.toggle('is-active', tNum === passo);
    tab.classList.toggle('is-completed', tNum < passo);
    if (tNum === passo) tab.setAttribute('aria-current', 'step');
    else tab.removeAttribute('aria-current');
  });

  if (passo === 2 && !inputTitulo.value.trim()) {
    inputTitulo.focus();
  } else if (passo === 3 && !inputNome.value.trim()) {
    inputNome.focus();
  }
}

function configurarWizard() {
  document.querySelectorAll('#categoria-grid .topic-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      const categoria = pill.dataset.categoria;
      portalState.categoria = categoria;
      portalState.tituloEditadoManual = false;

      document.querySelectorAll('#categoria-grid .topic-pill').forEach((item) => {
        const ativo = item === pill;
        item.classList.toggle('is-selected', ativo);
        item.setAttribute('aria-checked', String(ativo));
      });

      renderizarMotivosCategoria(categoria);
    });
  });

  document.querySelectorAll('#prioridade-grid .urgency-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      portalState.prioridade = pill.dataset.prioridade;
      document.querySelectorAll('#prioridade-grid .urgency-pill').forEach((item) => {
        const ativo = item === pill;
        item.classList.toggle('is-selected', ativo);
        item.setAttribute('aria-checked', String(ativo));
      });
    });
  });

  document.querySelectorAll('#contexto-chips .choice-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const texto = chip.dataset.contexto;
      if (portalState.contextos.has(texto)) {
        portalState.contextos.delete(texto);
        chip.classList.remove('is-selected');
        chip.setAttribute('aria-pressed', 'false');
      } else {
        portalState.contextos.add(texto);
        chip.classList.add('is-selected');
        chip.setAttribute('aria-pressed', 'true');
      }
    });
  });

  document.querySelectorAll('#setores-chips .choice-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      inputSetor.value = chip.dataset.setor;
      sincronizarChipSetor(inputSetor.value);
    });
  });

  if (inputSetor) {
    inputSetor.addEventListener('input', () => sincronizarChipSetor(inputSetor.value));
  }

  if (inputTitulo) {
    inputTitulo.addEventListener('input', () => {
      portalState.tituloEditadoManual = true;
    });
  }

  if (inputDescricao && descCounter) {
    const atualizarContador = () => {
      descCounter.textContent = `${inputDescricao.value.length} / 2200`;
    };
    inputDescricao.addEventListener('input', atualizarContador);
    atualizarContador();
  }

  document.querySelectorAll('[data-goto-step]').forEach((tab) => {
    tab.addEventListener('click', () => irParaPasso(Number(tab.dataset.gotoStep)));
  });

  btnStep1Next.addEventListener('click', () => irParaPasso(2));
  btnStep2Prev.addEventListener('click', () => irParaPasso(1));
  btnStep2Next.addEventListener('click', () => {
    if (validarPasso2()) irParaPasso(3);
  });
  btnStep3Prev.addEventListener('click', () => irParaPasso(2));

  renderizarMotivosCategoria(portalState.categoria);
  atualizarVisualWizard();
}

/* ==========================================================================
   Envio e Comprovante
   ========================================================================== */

function exibirComprovante(chamado) {
  portalState.ultimoProtocoloCriado = chamado;
  receiptProtocolNum.textContent = `#${chamado.id}`;
  receiptSummary.replaceChildren();

  const itens = [
    { label: 'Solicitante', value: chamado.solicitante },
    { label: 'Área', value: chamado.categoria },
    { label: 'Urgência', value: LABELS_URGENCIA_HUMANA[chamado.prioridade] || LABELS_PRIORIDADE[chamado.prioridade] },
    { label: 'Status', value: 'Recebido pela TI' },
    { label: 'Resumo', value: chamado.titulo, full: true },
  ];

  itens.forEach((item) => {
    const box = document.createElement('div');
    if (item.full) box.className = 'receipt-item-full';

    const lbl = document.createElement('span');
    lbl.className = 'receipt-item-label';
    lbl.textContent = item.label;

    const val = document.createElement('span');
    val.className = 'receipt-item-value';
    val.textContent = item.value;

    box.append(lbl, val);
    receiptSummary.appendChild(box);
  });

  portalForm.classList.add('hidden');
  portalReceipt.classList.remove('hidden');
  portalReceipt.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
}

function restaurarFormulario() {
  portalState.contextos.clear();
  portalState.tituloEditadoManual = false;
  inputDescricao.value = '';
  if (descCounter) descCounter.textContent = '0 / 2200';
  document.querySelectorAll('#contexto-chips .choice-chip').forEach((chip) => {
    chip.classList.remove('is-selected');
    chip.setAttribute('aria-pressed', 'false');
  });
  renderizarMotivosCategoria(portalState.categoria);
  portalReceipt.classList.add('hidden');
  portalForm.classList.remove('hidden');
  irParaPasso(1);
}

portalForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (portalState.step === 1) {
    irParaPasso(2);
    return;
  }
  if (portalState.step === 2) {
    if (validarPasso2()) irParaPasso(3);
    return;
  }

  const nome = inputNome.value.trim();
  const setor = inputSetor.value.trim();
  const titulo = inputTitulo.value.trim();
  const descricao = montarDescricaoEstruturada();

  if (!nome || !setor) {
    mostrarToast('Informe seu nome e setor para enviar a solicitação.', 'error');
    if (!nome) inputNome.focus();
    else inputSetor.focus();
    return;
  }

  if (!titulo || !inputDescricao.value.trim()) {
    irParaPasso(2);
    validarPasso2();
    return;
  }

  const solicitante = `${nome} (${setor})`;
  btnEnviarPortal.disabled = true;

  try {
    const criado = await portalRequest('/chamados', {
      method: 'POST',
      body: JSON.stringify({
        titulo,
        descricao,
        solicitante,
        categoria: portalState.categoria,
        prioridade: portalState.prioridade,
      }),
    });

    salvarPerfilLocal(nome, setor);
    salvarProtocoloRecente(criado);
    exibirComprovante(criado);
    mostrarToast(`Protocolo #${criado.id} enviado!`, 'success');
  } catch (err) {
    mostrarToast(`Não foi possível enviar: ${err.message}`, 'error');
  } finally {
    btnEnviarPortal.disabled = false;
  }
});

btnCopiarProtocolo.addEventListener('click', async () => {
  if (!portalState.ultimoProtocoloCriado) return;
  const texto = `#${portalState.ultimoProtocoloCriado.id}`;
  try {
    await navigator.clipboard.writeText(texto);
    mostrarToast(`Protocolo ${texto} copiado!`, 'success');
  } catch (_err) {
    mostrarToast(`Seu protocolo é ${texto}.`, 'success');
  }
});

btnAcompanharRecemCriado.addEventListener('click', () => {
  if (!portalState.ultimoProtocoloCriado) return;
  const id = portalState.ultimoProtocoloCriado.id;
  trackInput.value = `#${id}`;
  alternarAba('acompanhar');
  executarConsulta(`#${id}`);
});

btnNovoProtocolo.addEventListener('click', restaurarFormulario);

/* ==========================================================================
   Navegação entre Abas do Portal
   ========================================================================== */

function alternarAba(novaAba) {
  portalState.tab = novaAba === 'acompanhar' ? 'acompanhar' : 'abrir';

  document.querySelectorAll('[data-portal-tab]').forEach((btn) => {
    const ativo = btn.dataset.portalTab === portalState.tab;
    btn.classList.toggle('active', ativo);
    btn.setAttribute('aria-selected', String(ativo));
  });

  panelAbrir.classList.toggle('hidden', portalState.tab !== 'abrir');
  panelAcompanhar.classList.toggle('hidden', portalState.tab !== 'acompanhar');

  if (portalState.tab === 'acompanhar') {
    if (!trackInput.value.trim()) {
      executarConsulta('');
    }
  }
}

/* ==========================================================================
   Acompanhamento de Chamados (Linha do Tempo + Atualização Ao Vivo)
   ========================================================================== */

function renderizarSkeletonConsulta() {
  trackingResults.replaceChildren();
  const skel = document.createElement('div');
  skel.className = 'track-skeleton';
  skel.setAttribute('aria-hidden', 'true');

  ['40%', '72%', '100%', '55%'].forEach((largura) => {
    const line = document.createElement('div');
    line.className = 'skeleton-line';
    line.style.width = largura;
    skel.appendChild(line);
  });

  trackingResults.appendChild(skel);
}

function renderizarEstadoVazioConsulta(titulo, descricao) {
  trackingResults.replaceChildren();
  const box = document.createElement('div');
  box.className = 'track-empty';

  const strong = document.createElement('strong');
  strong.textContent = titulo;

  const p = document.createElement('p');
  p.textContent = descricao;

  box.append(strong, p);
  trackingResults.appendChild(box);
}

function construirStepperStatus(statusAtual) {
  const etapas = [
    { key: 'aberto', num: '1', label: 'Recebido', desc: 'Na fila da TI' },
    { key: 'em_andamento', num: '2', label: 'Em andamento', desc: 'Analista atuando' },
    { key: 'resolvido', num: '3', label: 'Resolvido', desc: 'Concluído' },
  ];

  const indiceAtual = Math.max(0, etapas.findIndex((e) => e.key === statusAtual));
  const stepper = document.createElement('div');
  stepper.className = 'status-stepper';
  stepper.setAttribute('role', 'list');
  stepper.setAttribute('aria-label', 'Progresso do atendimento');

  etapas.forEach((etapa, idx) => {
    const item = document.createElement('div');
    item.className = `stepper-step step-${etapa.key}`;
    item.setAttribute('role', 'listitem');

    if (idx < indiceAtual) {
      item.classList.add('is-done');
    } else if (idx === indiceAtual) {
      item.classList.add('is-current');
      item.setAttribute('aria-current', 'step');
    }

    const node = document.createElement('div');
    node.className = 'stepper-node';
    if (idx < indiceAtual || (etapa.key === 'resolvido' && idx === indiceAtual)) {
      node.appendChild(criarSvgCheck());
    } else {
      node.textContent = etapa.num;
    }

    const lbl = document.createElement('span');
    lbl.className = 'stepper-label';
    lbl.textContent = etapa.label;

    const desc = document.createElement('span');
    desc.className = 'stepper-desc';
    desc.textContent = etapa.desc;

    item.append(node, lbl, desc);
    stepper.appendChild(item);
  });

  return stepper;
}

function criarCardAcompanhamento(chamado, destaqueAoVivo = false) {
  const card = document.createElement('article');
  card.className = 'track-card';
  card.dataset.trackId = String(chamado.id);
  if (destaqueAoVivo) {
    card.classList.add('is-live-updated');
    setTimeout(() => card.classList.remove('is-live-updated'), 1800);
  }

  const head = document.createElement('div');
  head.className = 'track-card-head';

  const headLeft = document.createElement('div');
  const idRow = document.createElement('div');
  idRow.className = 'track-card-id-row';

  const protoPill = document.createElement('span');
  protoPill.className = 'track-protocol-pill';
  protoPill.textContent = `Protocolo #${chamado.id}`;

  const catPill = document.createElement('span');
  catPill.className = 'track-cat-pill';
  catPill.textContent = chamado.categoria;

  idRow.append(protoPill, catPill);

  const title = document.createElement('h3');
  title.className = 'track-card-title';
  title.textContent = chamado.titulo;

  headLeft.append(idRow, title);

  const prioBadge = document.createElement('span');
  prioBadge.className = `badge badge-priority-${chamado.prioridade}`;
  prioBadge.textContent = LABELS_PRIORIDADE[chamado.prioridade] || chamado.prioridade;

  head.append(headLeft, prioBadge);

  const stepper = construirStepperStatus(chamado.status);

  const desc = document.createElement('p');
  desc.className = 'track-card-desc';
  desc.textContent = chamado.descricao;

  const meta = document.createElement('div');
  meta.className = 'track-card-meta';

  const solSpan = document.createElement('span');
  solSpan.textContent = `Solicitante: ${chamado.solicitante}`;

  const dataSpan = document.createElement('span');
  dataSpan.textContent = `Aberto em ${formatarDataHora(chamado.criado_em)} • Atualizado em ${formatarDataHora(chamado.atualizado_em)}`;

  meta.append(solSpan, dataSpan);
  card.append(head, stepper, desc, meta);

  return card;
}

function renderizarResultadosConsulta(lista, destaqueId = null) {
  trackingResults.replaceChildren();
  if (!lista || lista.length === 0) {
    renderizarEstadoVazioConsulta(
      'Nenhum chamado encontrado',
      'Confira se o número do protocolo ou o nome informado estão corretos.'
    );
    return;
  }

  lista.forEach((chamado) => {
    const card = criarCardAcompanhamento(chamado, Number(destaqueId) === Number(chamado.id));
    trackingResults.appendChild(card);
  });
}

async function executarConsulta(termoBruto) {
  const termo = String(termoBruto || '').trim();
  portalState.ultimaConsulta = termo;

  renderizarSkeletonConsulta();

  const matchProtocolo = termo.match(/^#?(\d+)$/);

  try {
    if (!termo) {
      const lista = await portalRequest('/meus-chamados');
      portalState.chamadosExibidos = lista;
      if (recentCountPill) {
        recentCountPill.textContent = String(lista.length);
        recentCountPill.classList.toggle('hidden', lista.length === 0);
      }
      if (lista.length === 0) {
        renderizarEstadoVazioConsulta(
          'Você ainda não abriu chamados',
          'Assim que enviar sua primeira solicitação, ela aparecerá aqui com atualização ao vivo.'
        );
        return;
      }
      renderizarResultadosConsulta(lista);
      return;
    }

    if (matchProtocolo) {
      const id = Number(matchProtocolo[1]);
      const chamado = await portalRequest(`/chamados/${id}`);
      portalState.chamadosExibidos = [chamado];
      salvarProtocoloRecente(chamado);
      renderizarResultadosConsulta(portalState.chamadosExibidos);
    } else {
      const lista = await portalRequest(`/chamados?busca=${encodeURIComponent(termo)}`);
      portalState.chamadosExibidos = lista;
      renderizarResultadosConsulta(lista);
    }
  } catch (err) {
    portalState.chamadosExibidos = [];
    renderizarEstadoVazioConsulta('Não encontrado', err.message);
  }
}

trackForm.addEventListener('submit', (event) => {
  event.preventDefault();
  executarConsulta(trackInput.value);
});

btnLimparRecentes.addEventListener('click', () => {
  try {
    localStorage.removeItem(RECENT_PROTOCOLS_KEY);
  } catch (_e) {
    // Ignora
  }
  renderizarProtocolosRecentes();
  mostrarToast('Histórico local de protocolos limpo.', 'success');
});

/* ==========================================================================
   Sincronização em Tempo Real (SSE)
   ========================================================================== */

function atualizarIndicadorLive(conectado) {
  if (!portalLivePill || !portalLiveText) return;
  portalLivePill.classList.toggle('is-reconnecting', !conectado);
  portalLiveText.textContent = conectado ? 'Ao vivo' : 'Reconectando...';
}

async function sincronizarProtocoloAtualizado(evento) {
  const idAlvo = Number(evento.id);
  const idx = portalState.chamadosExibidos.findIndex((item) => Number(item.id) === idAlvo);
  if (idx === -1) return;

  try {
    const atualizado = await portalRequest(`/chamados/${idAlvo}`);
    const statusAnterior = portalState.chamadosExibidos[idx].status;
    portalState.chamadosExibidos[idx] = atualizado;
    renderizarResultadosConsulta(portalState.chamadosExibidos, idAlvo);

    if (statusAnterior !== atualizado.status) {
      const novoRotulo = LABELS_STATUS[atualizado.status] || atualizado.status;
      mostrarToast(`Protocolo #${idAlvo} atualizado para "${novoRotulo}".`, 'success');
    }
  } catch (_err) {
    portalState.chamadosExibidos[idx] = {
      ...portalState.chamadosExibidos[idx],
      status: evento.status || portalState.chamadosExibidos[idx].status,
      atualizado_em: evento.atualizado_em || portalState.chamadosExibidos[idx].atualizado_em,
    };
    renderizarResultadosConsulta(portalState.chamadosExibidos, idAlvo);
  }
}

function conectarTempoRealPortal() {
  if (typeof window.EventSource !== 'function') {
    atualizarIndicadorLive(false);
    return;
  }

  const sse = new EventSource(`${PORTAL_API}/eventos`);
  portalState.sse = sse;

  sse.addEventListener('conectado', () => {
    atualizarIndicadorLive(true);
  });

  sse.addEventListener('chamado:atualizado', (event) => {
    try {
      const dados = JSON.parse(event.data);
      sincronizarProtocoloAtualizado(dados);
    } catch (_err) {
      // Ignora
    }
  });

  sse.addEventListener('chamado:excluido', (event) => {
    try {
      const dados = JSON.parse(event.data);
      const idExcluido = Number(dados.id);
      const existia = portalState.chamadosExibidos.some((item) => Number(item.id) === idExcluido);
      if (!existia) return;
      portalState.chamadosExibidos = portalState.chamadosExibidos.filter(
        (item) => Number(item.id) !== idExcluido
      );
      renderizarResultadosConsulta(portalState.chamadosExibidos);
      mostrarToast(`Protocolo #${idExcluido} foi removido do quadro pela equipe.`, 'error');
    } catch (_err) {
      // Ignora
    }
  });

  sse.onerror = () => {
    atualizarIndicadorLive(false);
    fetch('/api/auth/cliente/me')
      .then((r) => {
        if (r.status === 401) {
          sse.close();
          window.location.replace('/portal/login');
        }
      })
      .catch(() => {});
  };
}

if (btnPortalLogout) {
  btnPortalLogout.addEventListener('click', async () => {
    btnPortalLogout.disabled = true;
    try {
      await fetch('/api/auth/logout/cliente', { method: 'POST' });
    } finally {
      window.location.replace('/portal/login');
    }
  });
}

/* ==========================================================================
   Inicialização
   ========================================================================== */

document.querySelectorAll('[data-portal-tab]').forEach((btn) => {
  btn.addEventListener('click', () => alternarAba(btn.dataset.portalTab));
});

configurarTema();
configurarSpotlight();
configurarWizard();
carregarPerfilSalvo();
carregarUsuarioLogado();
renderizarProtocolosRecentes();
conectarTempoRealPortal();

const paramsUrl = new URLSearchParams(window.location.search);
const protocoloUrl = paramsUrl.get('protocolo');
if (protocoloUrl) {
  trackInput.value = protocoloUrl.startsWith('#') ? protocoloUrl : `#${protocoloUrl}`;
  alternarAba('acompanhar');
  executarConsulta(trackInput.value);
}
