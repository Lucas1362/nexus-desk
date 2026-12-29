const THEME_STORAGE_KEY = 'nexus-desk-theme';
const SIDEBAR_STORAGE_KEY = 'nexus-desk-sidebar';
const SIDEBAR_WIDTH_KEY = 'nexus-desk-sidebar-width';
const SIDEBAR_MIN_WIDTH = 210;
const SIDEBAR_MAX_WIDTH = 440;
const SIDEBAR_DEFAULT_WIDTH = 288;
const RADIAL_CIRCUMFERENCE = 2 * Math.PI * 19;

const state = {
  view: 'quadro',
  status: '',
  categoria: '',
  prioridade: '',
  busca: '',
  ordem: 'desc',
  chamados: [],
  resumo: { total: 0, abertos: 0, em_andamento: 0, resolvidos: 0 },
  chamadoParaExcluir: null,
  draggedId: null,
  pendingIds: new Set(),
  expandedMobileIds: new Set(),
  initialLoadDone: false,
};

const lastMetrics = {
  total: null,
  abertos: null,
  em_andamento: null,
  resolvidos: null,
};

const LABELS_PRIORIDADE = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
};

const LABELS_STATUS = {
  aberto: 'Aberto',
  em_andamento: 'Em andamento',
  resolvido: 'Resolvido',
};

const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Elementos DOM
const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const sidebarResizer = document.getElementById('sidebar-resizer');
const btnSidebarCollapse = document.getElementById('btn-sidebar-collapse');
const btnMobileMenu = document.getElementById('btn-mobile-menu');
const btnMobileMenuClose = document.getElementById('btn-mobile-menu-close');
const btnRailFiltros = document.getElementById('btn-rail-filtros');
const railFilterDot = document.getElementById('rail-filter-dot');
const activeFilterPill = document.getElementById('active-filter-pill');
const activeFilterText = document.getElementById('active-filter-text');
const appFavicon = document.getElementById('app-favicon');
const appAppleIcon = document.getElementById('app-apple-icon');
const brandLogoImg = document.getElementById('brand-logo-img');
const btnThemeToggle = document.getElementById('btn-theme-toggle');
const themeToggleLabel = document.getElementById('theme-toggle-label');
const inputImportarCsv = document.getElementById('input-importar-csv');
const tabelaBody = document.getElementById('tabela-chamados-body');
const planilhaMobileAccordion = document.getElementById('planilha-mobile-accordion');
const btnToggleAllMobile = document.getElementById('btn-toggle-all-mobile');
const sheetCounter = document.getElementById('sheet-counter');
const sheetTitle = document.getElementById('sheet-title');
const viewPlanilha = document.getElementById('view-planilha');
const viewQuadro = document.getElementById('view-quadro');

const radialProgressCircle = document.getElementById('radial-progress-circle');
const radialPercentText = document.getElementById('radial-percent-text');
const radialSubText = document.getElementById('radial-sub-text');
const progressBarRole = document.getElementById('progress-bar-role');

const filtroBusca = document.getElementById('filtro-busca');
const filtroCategoria = document.getElementById('filtro-categoria');
const filtroPrioridade = document.getElementById('filtro-prioridade');
const filtroOrdem = document.getElementById('filtro-ordem');

const modalChamado = document.getElementById('modal-chamado');
const modalTituloLabel = document.getElementById('modal-titulo-label');
const modalMeta = document.getElementById('modal-meta');
const formChamado = document.getElementById('form-chamado');
const inputId = document.getElementById('chamado-id');
const inputTitulo = document.getElementById('titulo');
const inputSolicitante = document.getElementById('solicitante');
const inputCategoria = document.getElementById('categoria');
const inputPrioridade = document.getElementById('prioridade');
const inputStatus = document.getElementById('status');
const inputDescricao = document.getElementById('descricao');

const modalExcluir = document.getElementById('modal-excluir');
const modalExcluirTexto = document.getElementById('modal-excluir-texto');
const btnConfirmarExcluir = document.getElementById('btn-confirmar-excluir');
const toastContainer = document.getElementById('toast-container');

/* ==========================================================================
   Sistema de Temas (Light Glass & Dark Glass)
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
  btnThemeToggle.setAttribute('aria-pressed', String(isDark));
  btnThemeToggle.setAttribute(
    'aria-label',
    isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro'
  );
  if (themeToggleLabel) {
    themeToggleLabel.textContent = isDark ? 'Tema Claro' : 'Tema Escuro';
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

  btnThemeToggle.addEventListener('click', () => {
    const proximo = obterTemaAtual() === 'dark' ? 'light' : 'dark';
    aplicarTema(proximo, true);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, proximo);
    } catch (_e) {
      // Ignora indisponibilidade de storage em modo restrito
    }
  });

  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = (event) => {
      try {
        if (localStorage.getItem(THEME_STORAGE_KEY)) return;
      } catch (_e) {
        return;
      }
      aplicarTema(event.matches ? 'dark' : 'light', true);
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onSystemChange);
    }
  }
}

/* ==========================================================================
   Menu Lateral Retrátil (Rail Desktop + Drawer Mobile)
   ========================================================================== */

function fecharDrawerMobile() {
  sidebar.classList.remove('is-mobile-open');
  sidebarBackdrop.classList.add('hidden');
  if (btnMobileMenu) btnMobileMenu.setAttribute('aria-expanded', 'false');
}

function abrirDrawerMobile() {
  sidebar.classList.add('is-mobile-open');
  sidebarBackdrop.classList.remove('hidden');
  if (btnMobileMenu) btnMobileMenu.setAttribute('aria-expanded', 'true');
}

function expandirSidebarEFocarBusca() {
  if (window.innerWidth <= 980) {
    abrirDrawerMobile();
  } else {
    document.documentElement.removeAttribute('data-sidebar');
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, 'expanded');
    } catch (_e) {
      // Ignora indisponibilidade de storage
    }
    if (btnSidebarCollapse) {
      btnSidebarCollapse.setAttribute('aria-expanded', 'true');
      btnSidebarCollapse.setAttribute('aria-label', 'Recolher menu lateral');
    }
  }
  setTimeout(() => filtroBusca && filtroBusca.focus(), 120);
}

function atualizarIndicadorFiltrosAtivos() {
  const ativos = [];
  if (state.busca) ativos.push(`"${state.busca}"`);
  if (state.categoria) ativos.push(state.categoria);
  if (state.prioridade) ativos.push(LABELS_PRIORIDADE[state.prioridade] || state.prioridade);
  if (state.view === 'planilha' && state.status) {
    ativos.push(LABELS_STATUS[state.status] || state.status);
  }
  if (state.ordem === 'asc') ativos.push('Mais antigos');

  const temFiltro = ativos.length > 0;
  if (railFilterDot) railFilterDot.classList.toggle('hidden', !temFiltro);
  if (activeFilterPill && activeFilterText) {
    activeFilterPill.classList.toggle('hidden', !temFiltro);
    activeFilterText.textContent =
      ativos.length === 1 ? `Filtro: ${ativos[0]}` : `${ativos.length} filtros ativos`;
  }
}

function configurarMenuLateral() {
  const sincronizarBotaoRetratil = () => {
    const recolhido = document.documentElement.getAttribute('data-sidebar') === 'collapsed';
    if (btnSidebarCollapse) {
      btnSidebarCollapse.setAttribute('aria-expanded', String(!recolhido));
      btnSidebarCollapse.setAttribute(
        'aria-label',
        recolhido ? 'Expandir menu lateral' : 'Recolher menu lateral'
      );
    }
  };

  sincronizarBotaoRetratil();

  if (btnSidebarCollapse) {
    btnSidebarCollapse.addEventListener('click', () => {
      const recolhido = document.documentElement.getAttribute('data-sidebar') === 'collapsed';
      if (recolhido) {
        document.documentElement.removeAttribute('data-sidebar');
      } else {
        document.documentElement.setAttribute('data-sidebar', 'collapsed');
      }
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, recolhido ? 'expanded' : 'collapsed');
      } catch (_e) {
        // Ignora indisponibilidade de storage
      }
      sincronizarBotaoRetratil();
    });
  }

  if (btnRailFiltros) {
    btnRailFiltros.addEventListener('click', expandirSidebarEFocarBusca);
  }

  if (activeFilterPill) {
    activeFilterPill.addEventListener('click', expandirSidebarEFocarBusca);
  }

  if (btnMobileMenu) {
    btnMobileMenu.addEventListener('click', () => {
      if (sidebar.classList.contains('is-mobile-open')) {
        fecharDrawerMobile();
      } else {
        abrirDrawerMobile();
      }
    });
  }

  if (btnMobileMenuClose) {
    btnMobileMenuClose.addEventListener('click', fecharDrawerMobile);
  }

  if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener('click', fecharDrawerMobile);
  }

  // Redimensionamento livre da largura do menu lateral no desktop
  if (sidebarResizer) {
    let arrastando = false;

    const aplicarLarguraSidebar = (px) => {
      const clamped = Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, Math.round(px)));
      document.documentElement.style.setProperty('--sidebar-width', `${clamped}px`);
      return clamped;
    };

    sidebarResizer.addEventListener('pointerdown', (event) => {
      if (window.innerWidth <= 980) return;
      event.preventDefault();
      arrastando = true;
      sidebar.classList.add('is-resizing');
      document.body.classList.add('is-sidebar-resizing');
      if (typeof sidebarResizer.setPointerCapture === 'function') {
        sidebarResizer.setPointerCapture(event.pointerId);
      }
    });

    sidebarResizer.addEventListener('pointermove', (event) => {
      if (!arrastando) return;
      const x = event.clientX;
      if (x < 145) {
        document.documentElement.setAttribute('data-sidebar', 'collapsed');
      } else {
        document.documentElement.removeAttribute('data-sidebar');
        aplicarLarguraSidebar(x);
      }
      sincronizarBotaoRetratil();
    });

    const finalizarRedimensionamento = () => {
      if (!arrastando) return;
      arrastando = false;
      sidebar.classList.remove('is-resizing');
      document.body.classList.remove('is-sidebar-resizing');

      const recolhido = document.documentElement.getAttribute('data-sidebar') === 'collapsed';
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, recolhido ? 'collapsed' : 'expanded');
        if (!recolhido) {
          const atual = parseInt(
            getComputedStyle(document.documentElement).getPropertyValue('--sidebar-width'),
            10
          );
          if (atual >= SIDEBAR_MIN_WIDTH && atual <= SIDEBAR_MAX_WIDTH) {
            localStorage.setItem(SIDEBAR_WIDTH_KEY, String(atual));
          }
        }
      } catch (_e) {
        // Ignora indisponibilidade de storage
      }
      sincronizarBotaoRetratil();
    };

    sidebarResizer.addEventListener('pointerup', finalizarRedimensionamento);
    sidebarResizer.addEventListener('pointercancel', finalizarRedimensionamento);

    sidebarResizer.addEventListener('dblclick', () => {
      if (window.innerWidth <= 980) return;
      document.documentElement.removeAttribute('data-sidebar');
      aplicarLarguraSidebar(SIDEBAR_DEFAULT_WIDTH);
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, 'expanded');
        localStorage.setItem(SIDEBAR_WIDTH_KEY, String(SIDEBAR_DEFAULT_WIDTH));
      } catch (_e) {
        // Ignora indisponibilidade de storage
      }
      sincronizarBotaoRetratil();
    });
  }

  window.addEventListener('resize', () => {
    if (window.innerWidth > 980) {
      fecharDrawerMobile();
    }
  });
}

/* ==========================================================================
   Spotlight / Reflexo de luz seguindo o ponteiro nas superfícies de vidro
   ========================================================================== */

function configurarSpotlightVidro() {
  if (prefersReducedMotion()) return;
  const superficies = document.querySelectorAll('.board-column');
  superficies.forEach((el) => {
    el.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      el.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
  });
}

/* ==========================================================================
   Utilitários, Toasts e Skeleton
   ========================================================================== */

function mostrarToast(mensagem, tipo = 'success') {
  const item = document.createElement('div');
  item.className = tipo === 'error' ? 'toast-item toast-error' : 'toast-item';
  item.setAttribute('role', 'status');
  item.textContent = mensagem;
  toastContainer.appendChild(item);

  const duracao = tipo === 'error' ? 4200 : 3000;
  setTimeout(() => {
    item.classList.add('is-leaving');
    setTimeout(() => item.remove(), prefersReducedMotion() ? 0 : 200);
  }, duracao);
}

function formatarData(valor) {
  if (!valor) return '—';
  const normalizado = valor.includes('T') ? valor : `${valor.replace(' ', 'T')}Z`;
  const data = new Date(normalizado);
  if (Number.isNaN(data.getTime())) return valor;
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderizarSkeletonKanban() {
  ['aberto', 'em_andamento', 'resolvido'].forEach((statusKey) => {
    const listEl = document.getElementById(`col-list-${statusKey}`);
    if (!listEl) return;
    listEl.replaceChildren();

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 2; i += 1) {
      const skel = document.createElement('div');
      skel.className = 'skeleton-card';
      skel.setAttribute('aria-hidden', 'true');

      const l1 = document.createElement('div');
      l1.className = 'skeleton-line w-40';
      const l2 = document.createElement('div');
      l2.className = 'skeleton-line w-75';
      const l3 = document.createElement('div');
      l3.className = 'skeleton-line w-95';
      const l4 = document.createElement('div');
      l4.className = 'skeleton-line w-60';

      skel.append(l1, l2, l3, l4);
      fragment.appendChild(skel);
    }
    listEl.appendChild(fragment);
  });
}

function renderizarSkeletonPlanilha() {
  tabelaBody.replaceChildren();
  const tableFrag = document.createDocumentFragment();
  const larguras = ['w-40', 'w-95', 'w-75', 'w-75', 'w-60', 'w-75', 'w-60', 'w-75'];

  for (let r = 0; r < 4; r += 1) {
    const tr = document.createElement('tr');
    tr.className = 'skeleton-row';
    tr.setAttribute('aria-hidden', 'true');
    larguras.forEach((cls) => {
      const td = document.createElement('td');
      const line = document.createElement('div');
      line.className = `skeleton-line ${cls}`;
      td.appendChild(line);
      tr.appendChild(td);
    });
    tableFrag.appendChild(tr);
  }
  tabelaBody.appendChild(tableFrag);

  planilhaMobileAccordion.replaceChildren();
  const mobileFrag = document.createDocumentFragment();
  for (let i = 0; i < 4; i += 1) {
    const skel = document.createElement('div');
    skel.className = 'skeleton-card';
    skel.setAttribute('aria-hidden', 'true');

    const l1 = document.createElement('div');
    l1.className = 'skeleton-line w-40';
    const l2 = document.createElement('div');
    l2.className = 'skeleton-line w-95';
    skel.append(l1, l2);
    mobileFrag.appendChild(skel);
  }
  planilhaMobileAccordion.appendChild(mobileFrag);
}

function renderizarSkeletonGeral() {
  renderizarSkeletonKanban();
  renderizarSkeletonPlanilha();
}

/* ==========================================================================
   Métricas e Barra de Progresso
   ========================================================================== */

function atualizarNumeroComAnimacao(elementId, chave, novoValor) {
  const el = document.getElementById(elementId);
  if (!el) return;
  const mudou = lastMetrics[chave] !== null && lastMetrics[chave] !== novoValor;
  lastMetrics[chave] = novoValor;
  el.textContent = String(novoValor);

  if (mudou && !prefersReducedMotion()) {
    el.classList.remove('is-updated');
    void el.offsetWidth;
    el.classList.add('is-updated');
  }
}

function atualizarMetricas(resumo) {
  const total = resumo.total || 0;
  const abertos = resumo.abertos || 0;
  const andamento = resumo.em_andamento || 0;
  const resolvidos = resumo.resolvidos || 0;
  const taxa = total > 0 ? Math.round((resolvidos / total) * 100) : 0;

  state.resumo = { total, abertos, em_andamento: andamento, resolvidos };

  atualizarNumeroComAnimacao('metric-total', 'total', total);
  atualizarNumeroComAnimacao('metric-abertos', 'abertos', abertos);
  atualizarNumeroComAnimacao('metric-andamento', 'em_andamento', andamento);
  atualizarNumeroComAnimacao('metric-resolvidos', 'resolvidos', resolvidos);

  const offset = RADIAL_CIRCUMFERENCE * (1 - taxa / 100);
  if (radialProgressCircle) {
    radialProgressCircle.style.strokeDasharray = `${RADIAL_CIRCUMFERENCE}`;
    radialProgressCircle.style.strokeDashoffset = `${offset}`;
  }
  if (radialPercentText) radialPercentText.textContent = `${taxa}%`;
  if (radialSubText) radialSubText.textContent = `${resolvidos} de ${total} concluídos`;
  if (progressBarRole) progressBarRole.setAttribute('aria-valuenow', String(taxa));
}

function ajustarResumoOtimista(statusAnterior, statusNovo) {
  if (statusAnterior === statusNovo) return;
  const copia = { ...state.resumo };
  const mapa = {
    aberto: 'abertos',
    em_andamento: 'em_andamento',
    resolvido: 'resolvidos',
  };
  const chaveAntes = mapa[statusAnterior];
  const chaveDepois = mapa[statusNovo];
  if (chaveAntes && copia[chaveAntes] > 0) copia[chaveAntes] -= 1;
  if (chaveDepois) copia[chaveDepois] += 1;
  atualizarMetricas(copia);
}

/* ==========================================================================
   Motor FLIP para Deslize Suave de Cards entre Colunas no Kanban Desktop
   ========================================================================== */

function capturarPosicoesKanban() {
  const posicoes = new Map();
  if (prefersReducedMotion() || state.view !== 'quadro') return posicoes;
  document.querySelectorAll('.board-card[data-id]').forEach((card) => {
    posicoes.set(card.dataset.id, card.getBoundingClientRect());
  });
  return posicoes;
}

function animarTransicaoFLIP(posicoesAntes, idMovido = null) {
  if (!posicoesAntes || posicoesAntes.size === 0 || prefersReducedMotion()) return;
  if (state.view !== 'quadro') return;

  const cardsNovos = document.querySelectorAll('.board-card[data-id]');
  const animados = [];

  cardsNovos.forEach((card) => {
    const antes = posicoesAntes.get(card.dataset.id);
    if (!antes) return;

    const depois = card.getBoundingClientRect();
    const dx = antes.left - depois.left;
    const dy = antes.top - depois.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

    card.classList.add('is-flipping');
    card.style.transition = 'none';
    card.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    animados.push(card);
  });

  if (!animados.length) return;

  // Força reflow único para iniciar todas as transições juntas em 60fps
  void document.body.offsetWidth;

  requestAnimationFrame(() => {
    animados.forEach((card) => {
      const ehMovido = idMovido !== null && card.dataset.id === String(idMovido);
      const duracao = ehMovido ? '290ms' : '240ms';
      card.style.transition = `transform ${duracao} var(--ease-out)`;
      card.style.transform = 'translate3d(0, 0, 0)';

      const limpar = () => {
        card.classList.remove('is-flipping');
        card.style.transition = '';
        card.style.transform = '';
        if (ehMovido) {
          card.classList.add('is-just-landed');
          setTimeout(() => card.classList.remove('is-just-landed'), 440);
        }
      };

      card.addEventListener('transitionend', limpar, { once: true });
      setTimeout(limpar, 340);
    });
  });
}

/* ==========================================================================
   Atualização Otimista de Status com Rollback + Transição FLIP
   ========================================================================== */

async function alterarStatusComOtimismo(chamadoId, novoStatus, opcoes = {}) {
  const { usarFlip = true, destacarPouso = false } = opcoes;
  const idNum = Number(chamadoId);
  if (state.pendingIds.has(idNum)) return;

  const alvo = state.chamados.find((c) => Number(c.id) === idNum);
  if (!alvo || alvo.status === novoStatus) return;

  const statusAnterior = alvo.status;
  const resumoAnterior = { ...state.resumo };
  const posicoesAntes = usarFlip ? capturarPosicoesKanban() : null;

  state.pendingIds.add(idNum);
  alvo.status = novoStatus;
  ajustarResumoOtimista(statusAnterior, novoStatus);
  renderizarTodasVisualizacoes();
  if (usarFlip) {
    animarTransicaoFLIP(posicoesAntes, idNum);
  } else if (destacarPouso && !prefersReducedMotion()) {
    const novoCard = document.querySelector(`.board-card[data-id="${idNum}"]`);
    if (novoCard) {
      novoCard.classList.add('is-just-landed');
      setTimeout(() => novoCard.classList.remove('is-just-landed'), 480);
    }
  }

  try {
    marcarMutacaoLocal(idNum);
    const atualizado = await NexusAPI.alterarStatus(idNum, novoStatus);
    if (atualizado) {
      Object.assign(alvo, atualizado);
    }
    const resumoReal = await NexusAPI.obterResumo();
    atualizarMetricas(resumoReal);
    mostrarToast(`Chamado #${idNum} movido para "${LABELS_STATUS[novoStatus]}".`, 'success');
  } catch (err) {
    const posicoesErro = capturarPosicoesKanban();
    alvo.status = statusAnterior;
    atualizarMetricas(resumoAnterior);
    renderizarTodasVisualizacoes();
    animarTransicaoFLIP(posicoesErro, idNum);
    mostrarToast(`Erro ao atualizar chamado #${idNum}: ${err.message}`, 'error');
  } finally {
    state.pendingIds.delete(idNum);
    // Atualiza apenas controles desabilitados sem re-disparar animação de entrada
    document.querySelectorAll(`[data-id="${idNum}"] .btn-concluir`).forEach((ctrl) => {
      ctrl.disabled = false;
    });
  }
}

/* ==========================================================================
   Construção Segura de Componentes DOM (document.createElement + textContent)
   ========================================================================== */

function criarCheckSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '13');
  svg.setAttribute('height', '13');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const poly = document.createElementNS(ns, 'polyline');
  poly.setAttribute('points', '20 6 9 17 4 12');
  svg.appendChild(poly);
  return svg;
}

function criarBotaoConcluir(chamado) {
  const busy = state.pendingIds.has(Number(chamado.id));
  const resolvido = chamado.status === 'resolvido';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = resolvido ? 'btn-concluir is-done' : 'btn-concluir';
  btn.disabled = busy;
  btn.setAttribute('aria-pressed', String(resolvido));
  btn.setAttribute(
    'aria-label',
    resolvido
      ? `Reabrir chamado ${chamado.id}`
      : `Marcar chamado ${chamado.id} como concluído`
  );
  btn.title = resolvido ? 'Clique para reabrir o chamado' : 'Marcar como concluído';

  const texto = document.createElement('span');
  texto.textContent = resolvido ? 'Concluído' : 'Concluir';
  btn.append(criarCheckSvg(), texto);

  btn.addEventListener('click', () => {
    const destino = resolvido ? 'aberto' : 'resolvido';
    alterarStatusComOtimismo(chamado.id, destino);
  });

  return btn;
}

function criarBadgeStatus(status) {
  const badge = document.createElement('span');
  const chave = LABELS_STATUS[status] ? status : 'aberto';
  badge.className = `status-pill status-pill-${chave}`;
  badge.textContent = LABELS_STATUS[chave];
  return badge;
}

function criarBadgePrioridade(prioridade) {
  const pill = document.createElement('span');
  const chave = LABELS_PRIORIDADE[prioridade] ? prioridade : 'media';
  pill.className = `pill pill-${chave}`;
  pill.textContent = LABELS_PRIORIDADE[chave];
  return pill;
}

function criarCardKanban(chamado) {
  const card = document.createElement('article');
  card.className =
    chamado.status === 'resolvido' ? 'board-card is-resolved' : 'board-card';
  card.dataset.id = String(chamado.id);
  card.dataset.status = chamado.status;

  card.addEventListener('pointerdown', (event) => {
    iniciarArrasteContinuo(event, card, chamado);
  });

  const top = document.createElement('div');
  top.className = 'board-card-top';

  const idCat = document.createElement('div');
  idCat.className = 'card-id-cat';

  const idSpan = document.createElement('span');
  idSpan.textContent = `#${chamado.id}`;

  const catChip = document.createElement('span');
  catChip.className = 'category-chip';
  catChip.textContent = chamado.categoria;

  idCat.append(idSpan, catChip);
  top.append(idCat, criarBadgePrioridade(chamado.prioridade));

  const tituloBtn = document.createElement('button');
  tituloBtn.type = 'button';
  tituloBtn.className = 'task-title-btn';
  tituloBtn.textContent = chamado.titulo;
  tituloBtn.addEventListener('click', () => abrirModalEdicao(chamado));

  const desc = document.createElement('p');
  desc.className = 'board-card-desc';
  desc.textContent = chamado.descricao;

  const meta = document.createElement('div');
  meta.className = 'board-card-meta';

  const solicitanteSpan = document.createElement('span');
  solicitanteSpan.textContent = `Solicitante: ${chamado.solicitante}`;

  const dataSpan = document.createElement('span');
  dataSpan.textContent = formatarData(chamado.criado_em);

  meta.append(solicitanteSpan, dataSpan);

  const footer = document.createElement('div');
  footer.className = 'board-card-footer';
  footer.appendChild(criarBotaoConcluir(chamado));

  const acoes = document.createElement('div');
  acoes.className = 'row-actions';

  const btnEditar = document.createElement('button');
  btnEditar.type = 'button';
  btnEditar.className = 'btn btn-secondary btn-sm';
  btnEditar.textContent = 'Detalhes';
  btnEditar.addEventListener('click', () => abrirModalEdicao(chamado));

  const btnExcluir = document.createElement('button');
  btnExcluir.type = 'button';
  btnExcluir.className = 'btn btn-danger btn-sm';
  btnExcluir.textContent = 'Excluir';
  btnExcluir.addEventListener('click', () => abrirModalExclusao(chamado));

  acoes.append(btnEditar, btnExcluir);
  footer.appendChild(acoes);

  card.append(top, tituloBtn, desc, meta, footer);
  return card;
}

function renderizarQuadro(chamados) {
  const grupos = {
    aberto: [],
    em_andamento: [],
    resolvido: [],
  };

  chamados.forEach((c) => {
    if (grupos[c.status]) grupos[c.status].push(c);
  });

  Object.entries(grupos).forEach(([statusKey, lista]) => {
    const countEl = document.getElementById(`col-count-${statusKey}`);
    const listEl = document.getElementById(`col-list-${statusKey}`);
    countEl.textContent = String(lista.length);
    listEl.replaceChildren();

    if (!lista.length) {
      const vazio = document.createElement('p');
      vazio.className = 'board-empty';
      vazio.textContent = 'Arraste um chamado para cá ou crie um novo registro.';
      listEl.appendChild(vazio);
      return;
    }

    const fragment = document.createDocumentFragment();
    lista.forEach((chamado) => {
      fragment.appendChild(criarCardKanban(chamado));
    });
    listEl.appendChild(fragment);
  });
}

function criarChevronSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '15');
  svg.setAttribute('height', '15');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const poly = document.createElementNS(ns, 'polyline');
  poly.setAttribute('points', '6 9 12 15 18 9');
  svg.appendChild(poly);
  return svg;
}

function atualizarBotaoExpandirTodosMobile(chamados) {
  if (!btnToggleAllMobile) return;
  const total = chamados.length;
  btnToggleAllMobile.classList.toggle('hidden', total === 0);
  if (!total) return;

  const todosAbertos = chamados.every((c) => state.expandedMobileIds.has(Number(c.id)));
  btnToggleAllMobile.textContent = todosAbertos ? 'Recolher todos' : 'Expandir todos';
  btnToggleAllMobile.setAttribute('aria-expanded', String(todosAbertos));
}

function renderizarPlanilhaMobile(chamados) {
  planilhaMobileAccordion.replaceChildren();
  atualizarBotaoExpandirTodosMobile(chamados);

  if (!chamados.length) {
    const vazio = document.createElement('p');
    vazio.className = 'sheet-mobile-empty';
    vazio.textContent = 'Nenhum chamado de TI encontrado para os filtros selecionados.';
    planilhaMobileAccordion.appendChild(vazio);
    return;
  }

  const fragment = document.createDocumentFragment();

  chamados.forEach((chamado, idx) => {
    const idNum = Number(chamado.id);
    const expanded = state.expandedMobileIds.has(idNum);

    const item = document.createElement('article');
    item.className = 'sheet-mobile-item';
    item.dataset.id = String(chamado.id);
    item.style.setProperty('--row-i', String(Math.min(idx, 8)));
    if (chamado.status === 'resolvido') item.classList.add('is-resolved');
    if (expanded) item.classList.add('is-expanded');

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'sheet-mobile-trigger';
    trigger.setAttribute('aria-expanded', String(expanded));

    const summary = document.createElement('div');
    summary.className = 'sheet-mobile-summary';

    const topRow = document.createElement('div');
    topRow.className = 'sheet-mobile-top';

    const dot = document.createElement('span');
    dot.className =
      chamado.status === 'resolvido'
        ? 'dot dot-green'
        : chamado.status === 'em_andamento'
          ? 'dot dot-amber'
          : 'dot dot-blue';
    dot.setAttribute('aria-hidden', 'true');

    const idSpan = document.createElement('span');
    idSpan.textContent = `#${chamado.id}`;

    const statusSpan = document.createElement('span');
    statusSpan.textContent = LABELS_STATUS[chamado.status] || chamado.status;

    topRow.append(dot, idSpan, statusSpan, criarBadgePrioridade(chamado.prioridade));

    const titleEl = document.createElement('span');
    titleEl.className = 'sheet-mobile-title';
    titleEl.textContent = chamado.titulo;

    summary.append(topRow, titleEl);

    const chevron = document.createElement('span');
    chevron.className = 'sheet-mobile-chevron';
    chevron.appendChild(criarChevronSvg());

    trigger.append(summary, chevron);

    const collapse = document.createElement('div');
    collapse.className = 'sheet-mobile-collapse';

    const collapseInner = document.createElement('div');
    collapseInner.className = 'sheet-mobile-collapse-inner';

    const body = document.createElement('div');
    body.className = 'sheet-mobile-body';

    const desc = document.createElement('p');
    desc.className = 'sheet-mobile-desc';
    desc.textContent = chamado.descricao;

    const metaGrid = document.createElement('div');
    metaGrid.className = 'sheet-mobile-meta-grid';

    const metaDados = [
      ['Solicitante', chamado.solicitante],
      ['Categoria', chamado.categoria],
      ['Aberto em', formatarData(chamado.criado_em)],
      ['Atualizado em', formatarData(chamado.atualizado_em)],
    ];

    metaDados.forEach(([rotulo, valor]) => {
      const box = document.createElement('div');
      box.className = 'sheet-mobile-meta-item';
      const lbl = document.createElement('span');
      lbl.className = 'sheet-mobile-meta-label';
      lbl.textContent = rotulo;
      const val = document.createElement('span');
      val.className = 'sheet-mobile-meta-value';
      val.textContent = valor;
      box.append(lbl, val);
      metaGrid.appendChild(box);
    });

    const controls = document.createElement('div');
    controls.className = 'sheet-mobile-controls';

    const actions = document.createElement('div');
    actions.className = 'sheet-mobile-actions';
    actions.appendChild(criarBotaoConcluir(chamado));

    const btnGroup = document.createElement('div');
    btnGroup.className = 'row-actions';

    const btnEditar = document.createElement('button');
    btnEditar.type = 'button';
    btnEditar.className = 'btn btn-secondary btn-sm';
    btnEditar.textContent = 'Detalhes';
    btnEditar.addEventListener('click', () => abrirModalEdicao(chamado));

    const btnExcluir = document.createElement('button');
    btnExcluir.type = 'button';
    btnExcluir.className = 'btn btn-danger btn-sm';
    btnExcluir.textContent = 'Excluir';
    btnExcluir.addEventListener('click', () => abrirModalExclusao(chamado));

    btnGroup.append(btnEditar, btnExcluir);
    actions.appendChild(btnGroup);
    controls.appendChild(actions);

    body.append(desc, metaGrid, controls);
    collapseInner.appendChild(body);
    collapse.appendChild(collapseInner);

    trigger.addEventListener('click', () => {
      const vaiExpandir = !item.classList.contains('is-expanded');
      item.classList.toggle('is-expanded', vaiExpandir);
      trigger.setAttribute('aria-expanded', String(vaiExpandir));
      if (vaiExpandir) {
        state.expandedMobileIds.add(idNum);
      } else {
        state.expandedMobileIds.delete(idNum);
      }
      atualizarBotaoExpandirTodosMobile(chamados);
    });

    item.append(trigger, collapse);
    fragment.appendChild(item);
  });

  planilhaMobileAccordion.appendChild(fragment);
}

function renderizarPlanilha(chamados) {
  const labelStatus = state.status ? LABELS_STATUS[state.status] : 'Todos';
  sheetTitle.textContent = `Planilha de Chamados - ${labelStatus}`;
  sheetCounter.textContent =
    chamados.length === 1 ? '1 registro exibido' : `${chamados.length} registros exibidos`;

  tabelaBody.replaceChildren();
  renderizarPlanilhaMobile(chamados);

  if (!chamados.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 8;
    td.className = 'empty-cell';
    td.textContent = 'Nenhum chamado de TI encontrado para os filtros selecionados.';
    tr.appendChild(td);
    tabelaBody.appendChild(tr);
    return;
  }

  const fragment = document.createDocumentFragment();

  chamados.forEach((chamado, idx) => {
    const tr = document.createElement('tr');
    tr.className = 'is-entering';
    tr.style.setProperty('--row-i', String(Math.min(idx, 8)));
    tr.dataset.id = String(chamado.id);
    if (chamado.status === 'resolvido') tr.classList.add('is-resolved');

    const tdId = document.createElement('td');
    tdId.className = 'col-id';
    tdId.textContent = `#${chamado.id}`;

    const tdTitulo = document.createElement('td');
    const btnTitulo = document.createElement('button');
    btnTitulo.type = 'button';
    btnTitulo.className = 'task-title-btn';
    btnTitulo.textContent = chamado.titulo;
    btnTitulo.addEventListener('click', () => abrirModalEdicao(chamado));

    const preview = document.createElement('span');
    preview.className = 'task-desc-preview';
    preview.textContent = chamado.descricao;
    tdTitulo.append(btnTitulo, preview);

    const tdSolicitante = document.createElement('td');
    tdSolicitante.textContent = chamado.solicitante;

    const tdCategoria = document.createElement('td');
    const chip = document.createElement('span');
    chip.className = 'category-chip';
    chip.textContent = chamado.categoria;
    tdCategoria.appendChild(chip);

    const tdPrioridade = document.createElement('td');
    tdPrioridade.appendChild(criarBadgePrioridade(chamado.prioridade));

    const tdStatus = document.createElement('td');
    tdStatus.appendChild(criarBadgeStatus(chamado.status));

    const tdData = document.createElement('td');
    tdData.className = 'col-data';
    tdData.textContent = formatarData(chamado.criado_em);

    const tdAcoes = document.createElement('td');
    const acoesWrap = document.createElement('div');
    acoesWrap.className = 'row-actions';

    const btnConcluir = criarBotaoConcluir(chamado);

    const btnEditar = document.createElement('button');
    btnEditar.type = 'button';
    btnEditar.className = 'btn btn-secondary btn-sm';
    btnEditar.textContent = 'Detalhes';
    btnEditar.addEventListener('click', () => abrirModalEdicao(chamado));

    const btnExcluir = document.createElement('button');
    btnExcluir.type = 'button';
    btnExcluir.className = 'btn btn-danger btn-sm';
    btnExcluir.textContent = 'Excluir';
    btnExcluir.addEventListener('click', () => abrirModalExclusao(chamado));

    acoesWrap.append(btnConcluir, btnEditar, btnExcluir);
    tdAcoes.appendChild(acoesWrap);

    tr.append(
      tdId,
      tdTitulo,
      tdSolicitante,
      tdCategoria,
      tdPrioridade,
      tdStatus,
      tdData,
      tdAcoes
    );
    fragment.appendChild(tr);
  });

  tabelaBody.appendChild(fragment);
}

function obterChamadosVisiveis() {
  if (state.view === 'quadro' || !state.status) return state.chamados;
  return state.chamados.filter((c) => c.status === state.status);
}

function renderizarTodasVisualizacoes() {
  const visiveis = obterChamadosVisiveis();
  renderizarQuadro(state.chamados);
  renderizarPlanilha(visiveis);
}

function sincronizarBotoesAtivos(animarTrocaView = false) {
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.view);
  });

  document.querySelectorAll('[data-tab-status]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tabStatus === state.status);
  });

  const isPlanilha = state.view === 'planilha';
  viewPlanilha.classList.toggle('hidden', !isPlanilha);
  viewQuadro.classList.toggle('hidden', isPlanilha);
  atualizarIndicadorFiltrosAtivos();

  if (animarTrocaView && !prefersReducedMotion()) {
    const ativo = isPlanilha ? viewPlanilha : viewQuadro;
    ativo.classList.remove('is-view-entering');
    void ativo.offsetWidth;
    ativo.classList.add('is-view-entering');
  }
}

/* ==========================================================================
   Motor Contínuo de Arraste em 60fps (Click & Hold + Física + Placeholder + Pouso)
   ========================================================================== */

let dragSession = null;

function encontrarColunaSobPonteiro(clientX, clientY) {
  const colunas = document.querySelectorAll('.board-column[data-status]');
  for (const col of colunas) {
    const r = col.getBoundingClientRect();
    if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
      return col;
    }
  }
  // Se estiver ligeiramente fora verticalmente mas alinhado horizontalmente a uma coluna
  for (const col of colunas) {
    const r = col.getBoundingClientRect();
    if (clientX >= r.left && clientX <= r.right) {
      return col;
    }
  }
  return null;
}

function posicionarPlaceholderNaColuna(coluna, placeholder, clientY) {
  const lista = coluna.querySelector('.board-col-list');
  if (!lista) return;

  const statusDestino = coluna.dataset.status;
  placeholder.dataset.targetStatus = statusDestino;

  const cards = Array.from(
    lista.querySelectorAll('.board-card:not(.is-drag-source-hidden)')
  );

  let inserirAntes = null;
  for (const outro of cards) {
    const rect = outro.getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) {
      inserirAntes = outro;
      break;
    }
  }

  const jaNoLugar =
    placeholder.parentElement === lista &&
    (inserirAntes ? placeholder.nextElementSibling === inserirAntes : lista.lastElementChild === placeholder);

  if (jaNoLugar) return;

  const posicoesAntes = capturarPosicoesKanban();
  if (inserirAntes) {
    lista.insertBefore(placeholder, inserirAntes);
  } else {
    lista.appendChild(placeholder);
  }

  // Oculta mensagem vazia enquanto o placeholder ocupa a coluna
  const vazio = lista.querySelector('.board-empty');
  if (vazio) vazio.classList.add('hidden');

  animarTransicaoFLIP(posicoesAntes);
}

function limparDestaquesColunas() {
  document.querySelectorAll('.board-column.is-drag-over').forEach((col) => {
    col.classList.remove('is-drag-over');
  });
  document.querySelectorAll('.board-empty.hidden').forEach((el) => {
    const lista = el.parentElement;
    if (lista && !lista.querySelector('.board-card:not(.is-drag-source-hidden), .drag-placeholder')) {
      el.classList.remove('hidden');
    }
  });
}

function iniciarArrasteContinuo(event, card, chamado) {
  // Apenas botão principal do mouse/caneta; mantém touch livre para scroll + select/checkbox
  if (event.button !== 0 || event.pointerType === 'touch') return;
  if (state.pendingIds.has(Number(chamado.id))) return;
  if (event.target.closest('button, select, input, label, a, textarea')) return;

  const startX = event.clientX;
  const startY = event.clientY;
  const rectInicial = card.getBoundingClientRect();
  const offsetX = startX - rectInicial.left;
  const offsetY = startY - rectInicial.top;

  let ativo = false;
  let floating = null;
  let placeholder = null;
  let colunaAtual = card.closest('.board-column');
  let rafId = null;

  let targetX = rectInicial.left;
  let targetY = rectInicial.top;
  let currentX = rectInicial.left;
  let currentY = rectInicial.top;
  let lastPointerX = startX;
  let tiltAlvo = 0;
  let tiltAtual = 0;

  const ativarArraste = () => {
    if (ativo) return;
    ativo = true;
    state.draggedId = Number(chamado.id);

    placeholder = document.createElement('div');
    placeholder.className = 'drag-placeholder';
    placeholder.style.height = `${Math.round(rectInicial.height)}px`;
    placeholder.dataset.targetStatus = chamado.status;

    card.parentElement.insertBefore(placeholder, card);
    card.classList.add('is-drag-source-hidden');

    floating = card.cloneNode(true);
    floating.classList.remove('is-drag-source-hidden', 'is-flipping', 'is-just-landed');
    floating.classList.add('drag-floating-card');
    floating.dataset.hoverStatus = chamado.status;
    floating.style.width = `${Math.round(rectInicial.width)}px`;
    floating.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) scale(1.03)`;
    document.body.appendChild(floating);
    document.body.classList.add('is-card-dragging');

    if (colunaAtual) {
      colunaAtual.classList.add('is-drag-over');
    }

    const animarFrame = () => {
      if (!ativo || !floating) return;
      const fatorPos = prefersReducedMotion() ? 1 : 0.38;
      currentX += (targetX - currentX) * fatorPos;
      currentY += (targetY - currentY) * fatorPos;

      tiltAlvo *= 0.82;
      tiltAtual += (tiltAlvo - tiltAtual) * 0.24;
      const angulo = prefersReducedMotion() ? 0 : tiltAtual;
      const escala = prefersReducedMotion() ? 1 : 1.032;

      floating.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0) rotate(${angulo.toFixed(2)}deg) scale(${escala})`;
      rafId = requestAnimationFrame(animarFrame);
    };

    rafId = requestAnimationFrame(animarFrame);
  };

  const onPointerMove = (moveEvent) => {
    const dist = Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY);
    if (!ativo) {
      if (dist < 5) return;
      ativarArraste();
    }

    const vx = moveEvent.clientX - lastPointerX;
    lastPointerX = moveEvent.clientX;
    tiltAlvo = Math.max(-4.2, Math.min(4.2, vx * 0.28));

    targetX = moveEvent.clientX - offsetX;
    targetY = moveEvent.clientY - offsetY;

    const colunaSob = encontrarColunaSobPonteiro(moveEvent.clientX, moveEvent.clientY);
    if (colunaSob) {
      if (colunaSob !== colunaAtual) {
        if (colunaAtual) colunaAtual.classList.remove('is-drag-over');
        colunaAtual = colunaSob;
        colunaAtual.classList.add('is-drag-over');
        if (floating) floating.dataset.hoverStatus = colunaAtual.dataset.status;
      }
      posicionarPlaceholderNaColuna(colunaAtual, placeholder, moveEvent.clientY);
      limparEmptyStates();
    }
  };

  const limparEmptyStates = () => {
    document.querySelectorAll('.board-col-list').forEach((lista) => {
      const vazio = lista.querySelector('.board-empty');
      if (!vazio) return;
      const temItem = Boolean(
        lista.querySelector('.board-card:not(.is-drag-source-hidden), .drag-placeholder')
      );
      vazio.classList.toggle('hidden', temItem);
    });
  };

  const encerrar = (cancelado = false) => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerCancel);
    window.removeEventListener('keydown', onKeyDown);
    if (rafId) cancelAnimationFrame(rafId);
    dragSession = null;

    if (!ativo) return;
    ativo = false;
    state.draggedId = null;
    document.body.classList.remove('is-card-dragging');

    const statusDestino =
      !cancelado && colunaAtual ? colunaAtual.dataset.status : chamado.status;

    const destinoRect = cancelado
      ? rectInicial
      : placeholder
        ? placeholder.getBoundingClientRect()
        : rectInicial;

    const finalizarDOM = () => {
      if (floating) floating.remove();
      if (placeholder) placeholder.remove();
      card.classList.remove('is-drag-source-hidden');
      limparDestaquesColunas();

      if (!cancelado && statusDestino && statusDestino !== chamado.status) {
        alterarStatusComOtimismo(chamado.id, statusDestino, {
          usarFlip: false,
          destacarPouso: true,
        });
      }
    };

    if (prefersReducedMotion() || !floating) {
      finalizarDOM();
      return;
    }

    // Pouso contínuo suave até a posição exata do placeholder
    floating.classList.add('is-landing');
    floating.style.transform = `translate3d(${destinoRect.left.toFixed(1)}px, ${destinoRect.top.toFixed(1)}px, 0) rotate(0deg) scale(1)`;
    floating.style.boxShadow = 'var(--shadow-card)';

    let concluido = false;
    const done = () => {
      if (concluido) return;
      concluido = true;
      finalizarDOM();
    };
    floating.addEventListener('transitionend', done, { once: true });
    setTimeout(done, 260);
  };

  const onPointerUp = () => encerrar(false);
  const onPointerCancel = () => encerrar(true);
  const onKeyDown = (e) => {
    if (e.key === 'Escape') encerrar(true);
  };

  dragSession = { cancelar: () => encerrar(true) };
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown);
}

function configurarDragAndDropColunas() {
  // O motor contínuo de arraste usa Pointer Events diretamente nos cards e colunas
}

/* ==========================================================================
   Carregamento de Dados, Modais e Exportação CSV
   ========================================================================== */

async function atualizarPainel(comSkeleton = false) {
  sincronizarBotoesAtivos();
  const mostrarSkeleton = !state.initialLoadDone || comSkeleton;
  const inicio = Date.now();
  if (mostrarSkeleton) {
    renderizarSkeletonGeral();
  }

  try {
    const [chamados, resumo] = await Promise.all([
      NexusAPI.listarChamados({
        status: state.view === 'planilha' ? state.status : '',
        categoria: state.categoria,
        prioridade: state.prioridade,
        busca: state.busca,
        ordem: state.ordem,
      }),
      NexusAPI.obterResumo(),
    ]);

    if (mostrarSkeleton && !prefersReducedMotion()) {
      const decorrido = Date.now() - inicio;
      if (decorrido < 220) {
        await new Promise((resolve) => setTimeout(resolve, 220 - decorrido));
      }
    }

    state.initialLoadDone = true;
    state.chamados = chamados;
    atualizarMetricas(resumo);
    renderizarTodasVisualizacoes();
  } catch (err) {
    state.initialLoadDone = true;
    renderizarTodasVisualizacoes();
    mostrarToast(`Falha ao comunicar com a API: ${err.message}`, 'error');
  }
}

function abrirModalNovo() {
  formChamado.reset();
  inputId.value = '';
  inputPrioridade.value = 'media';
  inputStatus.value = 'aberto';
  modalTituloLabel.textContent = 'Novo Chamado de TI';
  modalMeta.classList.add('hidden');
  modalChamado.classList.remove('hidden');
  inputTitulo.focus();
}

function abrirModalEdicao(chamado) {
  inputId.value = String(chamado.id);
  inputTitulo.value = chamado.titulo;
  inputSolicitante.value = chamado.solicitante;

  const existeCategoria = Array.from(inputCategoria.options).some(
    (opt) => opt.value === chamado.categoria
  );
  if (!existeCategoria && chamado.categoria) {
    const opt = document.createElement('option');
    opt.value = chamado.categoria;
    opt.textContent = chamado.categoria;
    inputCategoria.appendChild(opt);
  }
  inputCategoria.value = chamado.categoria;
  inputPrioridade.value = chamado.prioridade;
  inputStatus.value = chamado.status;
  inputDescricao.value = chamado.descricao;

  modalTituloLabel.textContent = `Detalhes e Edição - Chamado #${chamado.id}`;
  modalMeta.textContent = `Aberto em ${formatarData(chamado.criado_em)} • Última atualização: ${formatarData(chamado.atualizado_em)}`;
  modalMeta.classList.remove('hidden');
  modalChamado.classList.remove('hidden');
  inputTitulo.focus();
}

function abrirModalExclusao(chamado) {
  state.chamadoParaExcluir = chamado;
  modalExcluirTexto.textContent = `Tem certeza que deseja excluir o chamado #${chamado.id} ("${chamado.titulo}")? Esta ação não pode ser desfeita.`;
  modalExcluir.classList.remove('hidden');
}

function fecharModal(id) {
  const modal = document.getElementById(id);
  if (!modal || modal.classList.contains('hidden')) return;

  if (prefersReducedMotion()) {
    modal.classList.add('hidden');
    if (id === 'modal-excluir') state.chamadoParaExcluir = null;
    return;
  }

  modal.classList.add('is-closing');
  setTimeout(() => {
    modal.classList.remove('is-closing');
    modal.classList.add('hidden');
    if (id === 'modal-excluir') state.chamadoParaExcluir = null;
  }, 185);
}

function animarRemocaoElementos(chamadoId) {
  const seletor = `[data-id="${chamadoId}"]`;
  const elementos = document.querySelectorAll(
    `.board-card${seletor}, tbody tr${seletor}, .sheet-mobile-item${seletor}`
  );
  if (!elementos.length || prefersReducedMotion()) return Promise.resolve();

  elementos.forEach((el) => el.classList.add('is-removing'));
  return new Promise((resolve) => setTimeout(resolve, 210));
}

function exportarCSV() {
  const lista = obterChamadosVisiveis();
  if (!lista.length) {
    mostrarToast('Não há chamados exibidos para exportar.', 'error');
    return;
  }

  const cabecalho = [
    'ID',
    'Título',
    'Descrição',
    'Solicitante',
    'Categoria',
    'Prioridade',
    'Status',
    'Aberto em',
    'Atualizado em',
  ];

  const escapar = (valor) => {
    const str = String(valor ?? '');
    const seguro = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${seguro.replace(/"/g, '""')}"`;
  };

  const linhas = lista.map((c) =>
    [
      c.id,
      c.titulo,
      c.descricao,
      c.solicitante,
      c.categoria,
      LABELS_PRIORIDADE[c.prioridade] || c.prioridade,
      LABELS_STATUS[c.status] || c.status,
      formatarData(c.criado_em),
      formatarData(c.atualizado_em),
    ]
      .map(escapar)
      .join(';')
  );

  const csv = `\uFEFF${cabecalho.map(escapar).join(';')}\n${linhas.join('\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const hoje = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `nexus-desk-chamados-${hoje}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  mostrarToast(`Planilha exportada (${lista.length} registros).`, 'success');
}

function parseLinhaCsv(linha, delimitador) {
  const valores = [];
  let atual = '';
  let emAspas = false;
  for (let i = 0; i < linha.length; i += 1) {
    const ch = linha[i];
    if (ch === '"') {
      if (emAspas && linha[i + 1] === '"') {
        atual += '"';
        i += 1;
      } else {
        emAspas = !emAspas;
      }
    } else if (ch === delimitador && !emAspas) {
      valores.push(atual.trim());
      atual = '';
    } else {
      atual += ch;
    }
  }
  valores.push(atual.trim());
  return valores;
}

function normalizarCabecalho(texto) {
  return String(texto || '')
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function normalizarPrioridadeCsv(valor) {
  const limpo = normalizarCabecalho(valor);
  if (limpo === 'alta' || limpo === 'baixa' || limpo === 'media') return limpo;
  return 'media';
}

function normalizarStatusCsv(valor) {
  const limpo = normalizarCabecalho(valor).replace(/\s+/g, '_');
  if (limpo === 'aberto' || limpo === 'em_andamento' || limpo === 'resolvido') return limpo;
  if (limpo === 'fechado' || limpo === 'concluido') return 'resolvido';
  return 'aberto';
}

async function importarCSVArquivo(arquivo) {
  if (!arquivo) return;
  try {
    const texto = await arquivo.text();
    const linhas = texto
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (linhas.length < 2) {
      mostrarToast('O CSV precisa ter cabeçalho e pelo menos 1 linha de chamado.', 'error');
      return;
    }

    const delimitador = linhas[0].includes(';') ? ';' : ',';
    const headers = parseLinhaCsv(linhas[0], delimitador).map(normalizarCabecalho);
    const idxTitulo = headers.findIndex((h) => h.includes('titulo'));
    const idxDesc = headers.findIndex((h) => h.includes('descri'));
    const idxSolic = headers.findIndex((h) => h.includes('solicit'));
    const idxCat = headers.findIndex((h) => h.includes('categ'));
    const idxPrio = headers.findIndex((h) => h.includes('priorid'));
    const idxStatus = headers.findIndex((h) => h.includes('status'));

    if (idxTitulo === -1) {
      mostrarToast('Cabeçalho "Título" não encontrado no arquivo CSV.', 'error');
      return;
    }

    let importados = 0;
    let ignorados = 0;

    for (let i = 1; i < linhas.length; i += 1) {
      const cols = parseLinhaCsv(linhas[i], delimitador);
      const titulo = (cols[idxTitulo] || '').trim();
      const descricao = (idxDesc >= 0 ? cols[idxDesc] : '')?.trim() || titulo;
      const solicitante = (idxSolic >= 0 ? cols[idxSolic] : '')?.trim() || 'Importado via CSV';
      const categoria = (idxCat >= 0 ? cols[idxCat] : '')?.trim() || 'Operações de TI';
      const prioridade = normalizarPrioridadeCsv(idxPrio >= 0 ? cols[idxPrio] : 'media');
      const status = normalizarStatusCsv(idxStatus >= 0 ? cols[idxStatus] : 'aberto');

      if (!titulo) {
        ignorados += 1;
        continue;
      }

      try {
        marcarMutacaoLocal('novo');
        const criadoCsv = await NexusAPI.criarChamado({
          titulo,
          descricao,
          solicitante,
          categoria,
          prioridade,
          status,
        });
        if (criadoCsv?.id) marcarMutacaoLocal(criadoCsv.id);
        importados += 1;
      } catch (_err) {
        ignorados += 1;
      }
    }

    if (importados > 0) {
      const sufixo = ignorados > 0 ? ` (${ignorados} ignorados)` : '';
      mostrarToast(`${importados} chamado(s) importado(s) do CSV${sufixo}.`, 'success');
      await atualizarPainel(true);
    } else {
      mostrarToast('Nenhum chamado válido pôde ser importado do CSV.', 'error');
    }
  } catch (err) {
    mostrarToast(`Falha ao ler arquivo CSV: ${err.message}`, 'error');
  } finally {
    inputImportarCsv.value = '';
  }
}

/* ==========================================================================
   Eventos e Inicialização
   ========================================================================== */

document.getElementById('btn-novo-chamado').addEventListener('click', () => {
  fecharDrawerMobile();
  abrirModalNovo();
});
document.getElementById('btn-recarregar').addEventListener('click', () => {
  fecharDrawerMobile();
  atualizarPainel(true);
});
document.getElementById('btn-exportar-csv').addEventListener('click', () => {
  fecharDrawerMobile();
  exportarCSV();
});
document.getElementById('btn-importar-csv').addEventListener('click', () => {
  fecharDrawerMobile();
  inputImportarCsv.click();
});
inputImportarCsv.addEventListener('change', () => {
  importarCSVArquivo(inputImportarCsv.files?.[0]);
});

if (btnToggleAllMobile) {
  btnToggleAllMobile.addEventListener('click', () => {
    const visiveis = obterChamadosVisiveis();
    const todosAbertos = visiveis.every((c) => state.expandedMobileIds.has(Number(c.id)));
    if (todosAbertos) {
      visiveis.forEach((c) => state.expandedMobileIds.delete(Number(c.id)));
    } else {
      visiveis.forEach((c) => state.expandedMobileIds.add(Number(c.id)));
    }
    renderizarPlanilhaMobile(visiveis);
  });
}

let buscaTimeout = null;

document.getElementById('btn-limpar-filtros').addEventListener('click', () => {
  clearTimeout(buscaTimeout);
  state.status = '';
  state.categoria = '';
  state.prioridade = '';
  state.busca = '';
  state.ordem = 'desc';
  filtroBusca.value = '';
  filtroCategoria.value = '';
  filtroPrioridade.value = '';
  filtroOrdem.value = 'desc';
  atualizarPainel();
});

document.querySelectorAll('[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => {
    fecharDrawerMobile();
    const proximaView = btn.dataset.view;
    if (proximaView === state.view) return;
    state.view = proximaView;
    if (state.view === 'quadro' && state.status) {
      state.status = '';
      sincronizarBotoesAtivos(true);
      atualizarPainel();
      return;
    }
    sincronizarBotoesAtivos(true);
  });
});

document.querySelectorAll('[data-tab-status]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.status = btn.dataset.tabStatus ?? '';
    atualizarPainel();
  });
});

filtroBusca.addEventListener('input', () => {
  clearTimeout(buscaTimeout);
  buscaTimeout = setTimeout(() => {
    state.busca = filtroBusca.value.trim();
    atualizarPainel();
  }, 200);
});

filtroCategoria.addEventListener('change', () => {
  state.categoria = filtroCategoria.value;
  atualizarPainel();
});

filtroPrioridade.addEventListener('change', () => {
  state.prioridade = filtroPrioridade.value;
  atualizarPainel();
});

filtroOrdem.addEventListener('change', () => {
  state.ordem = filtroOrdem.value;
  atualizarPainel();
});

formChamado.addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = inputId.value;
  const payload = {
    titulo: inputTitulo.value.trim(),
    solicitante: inputSolicitante.value.trim(),
    categoria: inputCategoria.value.trim(),
    prioridade: inputPrioridade.value,
    status: inputStatus.value,
    descricao: inputDescricao.value.trim(),
  };

  if (!payload.titulo || !payload.solicitante || !payload.categoria || !payload.descricao) {
    mostrarToast('Preencha todos os campos obrigatórios.', 'error');
    return;
  }

  try {
    marcarMutacaoLocal(id || 'novo');
    if (id) {
      await NexusAPI.atualizarChamado(id, payload);
      mostrarToast(`Chamado #${id} atualizado com sucesso.`, 'success');
    } else {
      const criado = await NexusAPI.criarChamado(payload);
      if (criado?.id) marcarMutacaoLocal(criado.id);
      mostrarToast('Chamado de TI registrado com sucesso.', 'success');
    }
    fecharModal('modal-chamado');
    await atualizarPainel();
  } catch (err) {
    mostrarToast(`Erro ao salvar chamado: ${err.message}`, 'error');
  }
});

btnConfirmarExcluir.addEventListener('click', async () => {
  if (!state.chamadoParaExcluir) return;
  const { id } = state.chamadoParaExcluir;
  btnConfirmarExcluir.disabled = true;

  try {
    marcarMutacaoLocal(id);
    await NexusAPI.excluirChamado(id);
    fecharModal('modal-excluir');
    await animarRemocaoElementos(id);
    mostrarToast(`Chamado #${id} excluído.`, 'success');
    await atualizarPainel();
  } catch (err) {
    mostrarToast(`Erro ao excluir chamado: ${err.message}`, 'error');
  } finally {
    btnConfirmarExcluir.disabled = false;
  }
});

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', () => fecharModal(btn.dataset.closeModal));
});

[modalChamado, modalExcluir].forEach((backdrop) => {
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) fecharModal(backdrop.id);
  });
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    fecharDrawerMobile();
    fecharModal('modal-chamado');
    fecharModal('modal-excluir');
  }
});

/* ==========================================================================
   Sincronização em Tempo Real (SSE) com o Portal do Solicitante
   ========================================================================== */

const mutacoesLocais = new Map();
let refreshTempoRealTimer = null;

function marcarMutacaoLocal(chave) {
  mutacoesLocais.set(String(chave), Date.now());
}

function foiMutacaoLocalRecente(id) {
  const agora = Date.now();
  for (const [k, ts] of mutacoesLocais.entries()) {
    if (agora - ts > 3500) mutacoesLocais.delete(k);
  }
  if (mutacoesLocais.has(String(id))) return true;
  if (mutacoesLocais.has('novo') && agora - mutacoesLocais.get('novo') < 2500) return true;
  return false;
}

function agendarSincronizacaoTempoReal(destaqueNovoId = null) {
  clearTimeout(refreshTempoRealTimer);
  refreshTempoRealTimer = setTimeout(async () => {
    if (state.draggedId !== null) {
      agendarSincronizacaoTempoReal(destaqueNovoId);
      return;
    }
    await atualizarPainel(false);
    if (destaqueNovoId) {
      const novoCard = document.querySelector(`.board-card[data-id="${destaqueNovoId}"]`);
      if (novoCard) {
        novoCard.classList.add('is-live-arrival');
        setTimeout(() => novoCard.classList.remove('is-live-arrival'), 2200);
      }
    }
  }, 140);
}

function conectarTempoRealEquipe() {
  if (typeof window.EventSource !== 'function') return;
  let sseReconectando = false;

  const sse = new EventSource('/api/chamados/eventos');

  sse.addEventListener('conectado', () => {
    if (sseReconectando) {
      sseReconectando = false;
      agendarSincronizacaoTempoReal();
    }
  });

  sse.addEventListener('chamado:criado', (event) => {
    try {
      const novo = JSON.parse(event.data);
      if (foiMutacaoLocalRecente(novo.id)) return;
      const resumoTitulo = String(novo.titulo || '').slice(0, 56);
      mostrarToast(`Novo chamado recebido (#${novo.id}): ${resumoTitulo}`, 'success');
      agendarSincronizacaoTempoReal(novo.id);
    } catch (_err) {
      // Ignora payload malformado
    }
  });

  sse.addEventListener('chamado:atualizado', (event) => {
    try {
      const atualizado = JSON.parse(event.data);
      if (state.pendingIds.has(Number(atualizado.id)) || foiMutacaoLocalRecente(atualizado.id)) {
        return;
      }
      agendarSincronizacaoTempoReal();
    } catch (_err) {
      // Ignora
    }
  });

  sse.addEventListener('chamado:excluido', (event) => {
    try {
      const removido = JSON.parse(event.data);
      if (foiMutacaoLocalRecente(removido.id)) return;
      agendarSincronizacaoTempoReal();
    } catch (_err) {
      // Ignora
    }
  });

  sse.onerror = () => {
    sseReconectando = true;
    fetch('/api/auth/me')
      .then((r) => {
        if (r.status === 401) {
          sse.close();
          window.location.replace('/suporte/login');
        }
      })
      .catch(() => {});
  };
}

const btnLogout = document.getElementById('btn-logout');
if (btnLogout) {
  btnLogout.addEventListener('click', async () => {
    btnLogout.disabled = true;
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.replace('/suporte/login');
    }
  });
}

configurarTema();
configurarMenuLateral();
configurarSpotlightVidro();
configurarDragAndDropColunas();
atualizarPainel();
conectarTempoRealEquipe();
