const THEME_STORAGE_KEY = 'nexus-desk-theme';
const RECENT_PROTOCOLS_KEY = 'nexus-desk-portal-protocolos';
const PORTAL_API = '/api/portal';

const LABELS_PRIORIDADE = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
};

const LABELS_STATUS = {
  aberto: 'Recebido',
  em_andamento: 'Em andamento',
  resolvido: 'Resolvido',
};

const PLACEHOLDERS_POR_CATEGORIA = {
  'Software e Sistemas': 'Ex.: Erro ao abrir planilha de fechamento no sistema',
  'Acesso e Senhas': 'Ex.: Sem acesso à VPN ou redefinição de senha de rede',
  'E-mail e Mensageria': 'Ex.: Não consigo enviar anexos no e-mail corporativo',
  'Infraestrutura e Rede': 'Ex.: Queda de conexão Wi-Fi na sala de reuniões',
  'Hardware e Equipamentos': 'Ex.: Monitor secundário não dá vídeo ao conectar',
  'Operações de TI': 'Ex.: Solicitação de validação em planilha de testes',
};

const portalState = {
  tab: 'abrir',
  categoria: 'Software e Sistemas',
  prioridade: 'media',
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
const recentCountPill = document.getElementById('recent-count-pill');

const panelAbrir = document.getElementById('panel-abrir');
const panelAcompanhar = document.getElementById('panel-acompanhar');
const portalForm = document.getElementById('portal-form');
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
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.erro || `Erro HTTP ${response.status}`);
  }
  return data;
}

/* ==========================================================================
   Toasts & Utilitários
   ========================================================================== */

function mostrarToast(mensagem, tipo = 'success') {
  if (!toastContainer) return;
  const toast = document.createElement('div');
  toast.className = `toast ${tipo === 'error' ? 'toast-error' : ''}`;
  toast.setAttribute('role', 'status');
  toast.textContent = mensagem;
  toastContainer.appendChild(toast);

  const duracao = tipo === 'error' ? 4200 : 3000;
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
      // Ignora indisponibilidade de storage
    }
  });
}

/* ==========================================================================
   Spotlight Sutil no Vidro
   ========================================================================== */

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
   Protocolos Recentes (localStorage)
   ========================================================================== */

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
    // Ignora indisponibilidade de storage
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

  if (portalState.tab === 'acompanhar' && portalState.chamadosExibidos.length === 0) {
    const recentes = carregarProtocolosRecentes();
    if (recentes.length > 0 && !trackInput.value.trim()) {
      trackInput.value = `#${recentes[0].id}`;
      executarConsulta(`#${recentes[0].id}`);
    } else if (!portalState.ultimaConsulta) {
      renderizarEstadoVazioConsulta(
        'Pronto para consultar',
        'Digite o número de um protocolo (ex.: #12) ou seu nome para acompanhar o status ao vivo.'
      );
    }
  }
}

/* ==========================================================================
   Formulário de Abertura de Chamado
   ========================================================================== */

function configurarSeletoresFormulario() {
  document.querySelectorAll('#categoria-grid .category-card').forEach((card) => {
    card.addEventListener('click', () => {
      const categoria = card.dataset.categoria;
      portalState.categoria = categoria;

      document.querySelectorAll('#categoria-grid .category-card').forEach((item) => {
        const selecionado = item === card;
        item.classList.toggle('is-selected', selecionado);
        item.setAttribute('aria-checked', String(selecionado));
      });

      if (inputTitulo && PLACEHOLDERS_POR_CATEGORIA[categoria]) {
        inputTitulo.placeholder = PLACEHOLDERS_POR_CATEGORIA[categoria];
      }
    });
  });

  document.querySelectorAll('#prioridade-grid .priority-option').forEach((opt) => {
    opt.addEventListener('click', () => {
      portalState.prioridade = opt.dataset.prioridade;

      document.querySelectorAll('#prioridade-grid .priority-option').forEach((item) => {
        const selecionado = item === opt;
        item.classList.toggle('is-selected', selecionado);
        item.setAttribute('aria-checked', String(selecionado));
      });
    });
  });

  if (inputDescricao && descCounter) {
    const atualizarContador = () => {
      descCounter.textContent = `${inputDescricao.value.length} / 2500`;
    };
    inputDescricao.addEventListener('input', atualizarContador);
    atualizarContador();
  }
}

function exibirComprovante(chamado) {
  portalState.ultimoProtocoloCriado = chamado;
  receiptProtocolNum.textContent = `#${chamado.id}`;
  receiptSummary.replaceChildren();

  const itens = [
    { label: 'Solicitante', value: chamado.solicitante },
    { label: 'Categoria', value: chamado.categoria },
    { label: 'Urgência', value: LABELS_PRIORIDADE[chamado.prioridade] || chamado.prioridade },
    { label: 'Status inicial', value: 'Recebido na fila de TI' },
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
  portalForm.reset();
  if (descCounter) descCounter.textContent = '0 / 2500';
  portalReceipt.classList.add('hidden');
  portalForm.classList.remove('hidden');
  if (inputNome) inputNome.focus();
}

portalForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const nome = inputNome.value.trim();
  const setor = inputSetor.value.trim();
  const titulo = inputTitulo.value.trim();
  const descricao = inputDescricao.value.trim();

  if (!nome || !setor || !titulo || !descricao) {
    mostrarToast('Preencha nome, setor, resumo e descrição para enviar o chamado.', 'error');
    if (!nome) inputNome.focus();
    else if (!setor) inputSetor.focus();
    else if (!titulo) inputTitulo.focus();
    else inputDescricao.focus();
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

    salvarProtocoloRecente(criado);
    exibirComprovante(criado);
    mostrarToast(`Protocolo #${criado.id} enviado para a equipe de TI!`, 'success');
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
    { key: 'aberto', num: '1', label: 'Recebido', desc: 'Na fila da equipe de TI' },
    { key: 'em_andamento', num: '2', label: 'Em andamento', desc: 'Analista atuando' },
    { key: 'resolvido', num: '3', label: 'Resolvido', desc: 'Atendimento concluído' },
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

  if (!termo) {
    renderizarEstadoVazioConsulta(
      'Informe um protocolo ou nome',
      'Digite por exemplo #14 ou o nome utilizado na abertura do chamado.'
    );
    return;
  }

  renderizarSkeletonConsulta();

  const matchProtocolo = termo.match(/^#?(\d+)$/);

  try {
    if (matchProtocolo) {
      const id = Number(matchProtocolo[1]);
      const chamado = await portalRequest(`/chamados/${id}`);
      portalState.chamadosExibidos = [chamado];
      salvarProtocoloRecente(chamado);
      renderizarResultadosConsulta(portalState.chamadosExibidos);
    } else {
      if (termo.length < 2) {
        renderizarEstadoVazioConsulta(
          'Digite um pouco mais',
          'Informe pelo menos 2 caracteres do seu nome ou setor, ou um número de protocolo (#ID).'
        );
        return;
      }
      const lista = await portalRequest(`/chamados?solicitante=${encodeURIComponent(termo)}`);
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
   Sincronização em Tempo Real (SSE) com o Painel da Equipe de TI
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
    // Se não puder recarregar, aplica os metadados já recebidos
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
      // Ignora payload malformado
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
  };
}

/* ==========================================================================
   Inicialização
   ========================================================================== */

document.querySelectorAll('[data-portal-tab]').forEach((btn) => {
  btn.addEventListener('click', () => alternarAba(btn.dataset.portalTab));
});

configurarTema();
configurarSpotlight();
configurarSeletoresFormulario();
renderizarProtocolosRecentes();
conectarTempoRealPortal();

// Suporte a link direto com protocolo na URL (ex.: /portal?protocolo=14)
const paramsUrl = new URLSearchParams(window.location.search);
const protocoloUrl = paramsUrl.get('protocolo');
if (protocoloUrl) {
  trackInput.value = protocoloUrl.startsWith('#') ? protocoloUrl : `#${protocoloUrl}`;
  alternarAba('acompanhar');
  executarConsulta(trackInput.value);
}
