const formChamado = document.getElementById('form-chamado');
const listaChamados = document.getElementById('lista-chamados');
const feedback = document.getElementById('feedback');
const filtroBusca = document.getElementById('filtro-busca');
const filtroStatus = document.getElementById('filtro-status');
const filtroPrioridade = document.getElementById('filtro-prioridade');

function setFeedback(mensagem) {
  feedback.textContent = mensagem;
}

async function carregarResumo() {
  const resumo = await NexusAPI.obterResumo();
  document.getElementById('metric-total').textContent = resumo.total;
  document.getElementById('metric-abertos').textContent = resumo.abertos;
  document.getElementById('metric-andamento').textContent = resumo.em_andamento;
  document.getElementById('metric-resolvidos').textContent = resumo.resolvidos;
}

function renderizarChamados(chamados) {
  if (!chamados.length) {
    listaChamados.innerHTML = '<p class="empty">Nenhum chamado encontrado.</p>';
    return;
  }

  listaChamados.innerHTML = '';
  chamados.forEach((chamado) => {
    const item = document.createElement('article');
    item.className = 'chamado-item';

    const info = document.createElement('div');
    const tituloEl = document.createElement('strong');
    tituloEl.textContent = `#${chamado.id} – ${chamado.titulo}`;

    const descEl = document.createElement('p');
    descEl.textContent = chamado.descricao;

    const metaEl = document.createElement('p');
    metaEl.className = 'chamado-meta';
    metaEl.textContent = `Solicitante: ${chamado.solicitante} | Categoria: ${chamado.categoria} | Prioridade: ${chamado.prioridade}`;

    info.append(tituloEl, descEl, metaEl);

    const acoes = document.createElement('div');
    acoes.className = 'chamado-acoes';

    const selectStatus = document.createElement('select');
    [
      ['aberto', 'Aberto'],
      ['em_andamento', 'Em andamento'],
      ['resolvido', 'Resolvido'],
    ].forEach(([valor, rotulo]) => {
      const option = document.createElement('option');
      option.value = valor;
      option.textContent = rotulo;
      option.selected = chamado.status === valor;
      selectStatus.appendChild(option);
    });

    selectStatus.addEventListener('change', async () => {
      try {
        await NexusAPI.atualizarStatus(chamado.id, selectStatus.value);
        await atualizarPainel();
      } catch (err) {
        setFeedback(`Erro ao atualizar status: ${err.message}`);
      }
    });

    const btnExcluir = document.createElement('button');
    btnExcluir.type = 'button';
    btnExcluir.className = 'btn-danger';
    btnExcluir.textContent = 'Excluir';
    btnExcluir.addEventListener('click', async () => {
      try {
        await NexusAPI.excluirChamado(chamado.id);
        await atualizarPainel();
      } catch (err) {
        setFeedback(`Erro ao excluir chamado: ${err.message}`);
      }
    });

    acoes.append(selectStatus, btnExcluir);
    item.append(info, acoes);
    listaChamados.appendChild(item);
  });
}

async function atualizarPainel() {
  try {
    const [chamados] = await Promise.all([
      NexusAPI.listarChamados({
        busca: filtroBusca.value.trim(),
        status: filtroStatus.value,
        prioridade: filtroPrioridade.value,
      }),
      carregarResumo(),
    ]);
    renderizarChamados(chamados);
  } catch (err) {
    setFeedback(`Não foi possível conectar à API (${err.message}).`);
  }
}

formChamado.addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = {
    titulo: document.getElementById('titulo').value.trim(),
    solicitante: document.getElementById('solicitante').value.trim(),
    categoria: document.getElementById('categoria').value.trim(),
    prioridade: document.getElementById('prioridade').value,
    descricao: document.getElementById('descricao').value.trim(),
  };

  if (!payload.titulo || !payload.solicitante || !payload.categoria || !payload.descricao) {
    setFeedback('Preencha todos os campos obrigatórios.');
    return;
  }

  try {
    await NexusAPI.criarChamado(payload);
    formChamado.reset();
    setFeedback('Chamado criado com sucesso.');
    await atualizarPainel();
  } catch (err) {
    setFeedback(`Erro ao criar chamado: ${err.message}`);
  }
});

[filtroBusca, filtroStatus, filtroPrioridade].forEach((el) => {
  el.addEventListener('input', atualizarPainel);
  el.addEventListener('change', atualizarPainel);
});

atualizarPainel();
