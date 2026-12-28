const THEME_STORAGE_KEY = 'nexus-desk-theme';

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
const btnThemeToggle = document.getElementById('btn-theme-toggle');
const apiStatusEl = document.getElementById('api-status');
const tabelaBody = document.getElementById('tabela-chamados-body');
const planilhaMobileAccordion = document.getElementById('planilha-mobile-accordion');
const btnToggleAllMobile = document.getElementById('btn-toggle-all-mobile');
const sheetCounter = document.getElementById('sheet-counter');
const sheetTitle = document.getElementById('sheet-title');
const viewPlanilha = document.getElementById('view-planilha');
const viewQuadro = document.getElementById('view-quadro');

const progressFill = document.getElementById('progress-fill');
const progressLabel = document.getElementById('progress-label');
const progressBarRole = document.getElementById('progress-bar-role');

const filtroBusca = document.getElementById('filtro-busca');
const planilhaStatusBar = document.getElementById('planilha-status-bar');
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

function atualizarBotaoTema(tema) {
  const isDark = tema === 'dark';
  btnThemeToggle.setAttribute('aria-pressed', String(isDark));
  btnThemeToggle.setAttribute(
    'aria-label',
    isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro'
  );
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
   Spotlight / Reflexo de luz seguindo o ponteiro nas superfícies de vidro
   ========================================================================== */

function configurarSpotlightVidro() {
  if (prefersReducedMotion()) return;
  const superficies = document.querySelectorAll(
    '.metric-card, .progress-panel, .toolbar-panel, .board-column'
  );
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
  const larguras = ['w-40', 'w-40', 'w-95', 'w-75', 'w-75', 'w-60', 'w-75', 'w-60', 'w-60'];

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

  document.getElementById('metric-taxa').textContent = `${taxa}% concluídos`;
  progressFill.style.width = `${taxa}%`;
  progressLabel.textContent = `${resolvidos} de ${total} resolvidos (${taxa}%)`;
  progressBarRole.setAttribute('aria-valuenow', String(taxa));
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
   Atualização Otimista de Status com Rollback
   ========================================================================== */

async function alterarStatusComOtimismo(chamadoId, novoStatus) {
  const idNum = Number(chamadoId);
  if (state.pendingIds.has(idNum)) return;

  const alvo = state.chamados.find((c) => Number(c.id) === idNum);
  if (!alvo || alvo.status === novoStatus) return;

  const statusAnterior = alvo.status;
  const resumoAnterior = { ...state.resumo };

  state.pendingIds.add(idNum);
  alvo.status = novoStatus;
  ajustarResumoOtimista(statusAnterior, novoStatus);
  renderizarTodasVisualizacoes();

  try {
    const atualizado = await NexusAPI.alterarStatus(idNum, novoStatus);
    if (atualizado) {
      Object.assign(alvo, atualizado);
    }
    const resumoReal = await NexusAPI.obterResumo();
    atualizarMetricas(resumoReal);
    mostrarToast(`Chamado #${idNum} movido para "${LABELS_STATUS[novoStatus]}".`, 'success');
  } catch (err) {
    alvo.status = statusAnterior;
    atualizarMetricas(resumoAnterior);
    mostrarToast(`Erro ao atualizar chamado #${idNum}: ${err.message}`, 'error');
  } finally {
    state.pendingIds.delete(idNum);
    renderizarTodasVisualizacoes();
  }
}

/* ==========================================================================
   Construção Segura de Componentes DOM (document.createElement + textContent)
   ========================================================================== */

function criarCheckboxConcluido(chamado, mostrarRotulo = true) {
  const busy = state.pendingIds.has(Number(chamado.id));
  const label = document.createElement('label');
  label.className = busy ? 'done-toggle is-busy' : 'done-toggle';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'done-checkbox';
  checkbox.checked = chamado.status === 'resolvido';
  checkbox.disabled = busy;
  checkbox.setAttribute('aria-label', `Marcar chamado ${chamado.id} como concluído`);

  checkbox.addEventListener('change', () => {
    const destino = checkbox.checked ? 'resolvido' : 'aberto';
    alterarStatusComOtimismo(chamado.id, destino);
  });

  label.appendChild(checkbox);
  if (mostrarRotulo) {
    const texto = document.createElement('span');
    texto.textContent = chamado.status === 'resolvido' ? 'Concluído' : 'Marcar como concluído';
    label.appendChild(texto);
  }

  return label;
}

function criarSeletorStatus(chamado) {
  const busy = state.pendingIds.has(Number(chamado.id));
  const select = document.createElement('select');
  select.className = `status-select status-${chamado.status}`;
  select.disabled = busy;
  select.setAttribute('aria-label', `Alterar status do chamado ${chamado.id}`);

  Object.entries(LABELS_STATUS).forEach(([valor, rotulo]) => {
    const opt = document.createElement('option');
    opt.value = valor;
    opt.textContent = rotulo;
    opt.selected = chamado.status === valor;
    select.appendChild(opt);
  });

  select.addEventListener('change', () => {
    alterarStatusComOtimismo(chamado.id, select.value);
  });

  return select;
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
  card.draggable = !state.pendingIds.has(Number(chamado.id));
  card.dataset.id = String(chamado.id);
  card.dataset.status = chamado.status;

  card.addEventListener('dragstart', (event) => {
    state.draggedId = Number(chamado.id);
    if (event.dataTransfer) {
      event.dataTransfer.setData('text/plain', String(chamado.id));
      event.dataTransfer.effectAllowed = 'move';
    }
    requestAnimationFrame(() => card.classList.add('is-dragging'));
  });

  card.addEventListener('dragend', () => {
    state.draggedId = null;
    card.classList.remove('is-dragging');
    document.querySelectorAll('.board-column.is-drag-over').forEach((col) => {
      col.classList.remove('is-drag-over');
    });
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

  const doneRow = document.createElement('div');
  doneRow.className = 'board-card-done-row';
  doneRow.appendChild(criarCheckboxConcluido(chamado, true));

  const footer = document.createElement('div');
  footer.className = 'board-card-footer';
  footer.appendChild(criarSeletorStatus(chamado));

  const acoes = document.createElement('div');
  acoes.className = 'row-actions';

  const btnEditar = document.createElement('button');
  btnEditar.type = 'button';
  btnEditar.className = 'btn btn-secondary btn-sm';
  btnEditar.textContent = 'Editar';
  btnEditar.addEventListener('click', () => abrirModalEdicao(chamado));

  const btnExcluir = document.createElement('button');
  btnExcluir.type = 'button';
  btnExcluir.className = 'btn btn-danger btn-sm';
  btnExcluir.textContent = 'Excluir';
  btnExcluir.addEventListener('click', () => abrirModalExclusao(chamado));

  acoes.append(btnEditar, btnExcluir);
  footer.appendChild(acoes);

  card.append(top, tituloBtn, desc, meta, doneRow, footer);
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
    controls.appendChild(criarCheckboxConcluido(chamado, true));

    const actions = document.createElement('div');
    actions.className = 'sheet-mobile-actions';
    actions.appendChild(criarSeletorStatus(chamado));

    const btnGroup = document.createElement('div');
    btnGroup.className = 'row-actions';

    const btnEditar = document.createElement('button');
    btnEditar.type = 'button';
    btnEditar.className = 'btn btn-secondary btn-sm';
    btnEditar.textContent = 'Editar';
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
  sheetTitle.textContent = `Planilha de Chamados – ${labelStatus}`;
  sheetCounter.textContent =
    chamados.length === 1 ? '1 registro exibido' : `${chamados.length} registros exibidos`;

  tabelaBody.replaceChildren();
  renderizarPlanilhaMobile(chamados);

  if (!chamados.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 9;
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

    const tdCheck = document.createElement('td');
    tdCheck.className = 'col-check';
    tdCheck.appendChild(criarCheckboxConcluido(chamado, false));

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
    tdStatus.appendChild(criarSeletorStatus(chamado));

    const tdData = document.createElement('td');
    tdData.className = 'col-data';
    tdData.textContent = formatarData(chamado.criado_em);

    const tdAcoes = document.createElement('td');
    const acoesWrap = document.createElement('div');
    acoesWrap.className = 'row-actions';

    const btnEditar = document.createElement('button');
    btnEditar.type = 'button';
    btnEditar.className = 'btn btn-secondary btn-sm';
    btnEditar.textContent = 'Editar';
    btnEditar.addEventListener('click', () => abrirModalEdicao(chamado));

    const btnExcluir = document.createElement('button');
    btnExcluir.type = 'button';
    btnExcluir.className = 'btn btn-danger btn-sm';
    btnExcluir.textContent = 'Excluir';
    btnExcluir.addEventListener('click', () => abrirModalExclusao(chamado));

    acoesWrap.append(btnEditar, btnExcluir);
    tdAcoes.appendChild(acoesWrap);

    tr.append(
      tdCheck,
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

function sincronizarBotoesAtivos() {
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.view);
  });

  document.querySelectorAll('[data-tab-status]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tabStatus === state.status);
  });

  const isPlanilha = state.view === 'planilha';
  planilhaStatusBar.classList.toggle('hidden', !isPlanilha);
  viewPlanilha.classList.toggle('hidden', !isPlanilha);
  viewQuadro.classList.toggle('hidden', isPlanilha);
}

/* ==========================================================================
   Drag and Drop Nativo nas Colunas Kanban (sem flicker)
   ========================================================================== */

function configurarDragAndDropColunas() {
  const colunas = document.querySelectorAll('.board-column[data-status]');

  colunas.forEach((coluna) => {
    coluna.addEventListener('dragover', (event) => {
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'move';
      }
      coluna.classList.add('is-drag-over');
    });

    coluna.addEventListener('dragleave', (event) => {
      if (!coluna.contains(event.relatedTarget)) {
        coluna.classList.remove('is-drag-over');
      }
    });

    coluna.addEventListener('drop', (event) => {
      event.preventDefault();
      coluna.classList.remove('is-drag-over');

      const idTransferido =
        event.dataTransfer?.getData('text/plain') || String(state.draggedId || '');
      const novoStatus = coluna.dataset.status;

      if (!idTransferido || !novoStatus) return;
      alterarStatusComOtimismo(Number(idTransferido), novoStatus);
    });
  });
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

    apiStatusEl.textContent = 'API online';
    apiStatusEl.className = 'api-indicator online';
  } catch (err) {
    state.initialLoadDone = true;
    renderizarTodasVisualizacoes();
    apiStatusEl.textContent = 'API offline';
    apiStatusEl.className = 'api-indicator offline';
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

  modalTituloLabel.textContent = `Detalhes e Edição – Chamado #${chamado.id}`;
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
  document.getElementById(id).classList.add('hidden');
  if (id === 'modal-excluir') state.chamadoParaExcluir = null;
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

  const escapar = (valor) => `"${String(valor ?? '').replace(/"/g, '""')}"`;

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

/* ==========================================================================
   Eventos e Inicialização
   ========================================================================== */

document.getElementById('btn-novo-chamado').addEventListener('click', abrirModalNovo);
document.getElementById('btn-recarregar').addEventListener('click', () => atualizarPainel(true));
document.getElementById('btn-exportar-csv').addEventListener('click', exportarCSV);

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

document.getElementById('btn-limpar-filtros').addEventListener('click', () => {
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
    state.view = btn.dataset.view;
    if (state.view === 'quadro' && state.status) {
      state.status = '';
      atualizarPainel();
      return;
    }
    sincronizarBotoesAtivos();
  });
});

document.querySelectorAll('[data-tab-status]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.status = btn.dataset.tabStatus ?? '';
    atualizarPainel();
  });
});

let buscaTimeout = null;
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
    if (id) {
      await NexusAPI.atualizarChamado(id, payload);
      mostrarToast(`Chamado #${id} atualizado com sucesso.`, 'success');
    } else {
      await NexusAPI.criarChamado(payload);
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
    fecharModal('modal-chamado');
    fecharModal('modal-excluir');
  }
});

configurarTema();
configurarSpotlightVidro();
configurarDragAndDropColunas();
atualizarPainel();
