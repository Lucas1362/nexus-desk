const { all, get, run } = require('../database/database');
const { emitirEventoChamado } = require('../utils/realtime');

const PRIORIDADES_VALIDAS = ['baixa', 'media', 'alta'];
const STATUS_VALIDOS = ['aberto', 'em_andamento', 'resolvido'];

const LIMITE_TITULO = 160;
const LIMITE_SOLICITANTE = 120;
const LIMITE_CATEGORIA = 80;
const LIMITE_DESCRICAO = 2500;

async function listarChamados(req, res, next) {
  try {
    const { status, prioridade, categoria, busca, ordem = 'desc' } = req.query;
    const condicoes = [];
    const params = [];

    if (status) {
      if (!STATUS_VALIDOS.includes(status)) {
        return res.status(400).json({ erro: 'Status inválido para filtro.' });
      }
      condicoes.push('status = ?');
      params.push(status);
    }

    if (prioridade) {
      if (!PRIORIDADES_VALIDAS.includes(prioridade)) {
        return res.status(400).json({ erro: 'Prioridade inválida para filtro.' });
      }
      condicoes.push('prioridade = ?');
      params.push(prioridade);
    }

    if (categoria && categoria.trim()) {
      condicoes.push('categoria = ?');
      params.push(categoria.trim());
    }

    if (busca && busca.trim()) {
      condicoes.push('(titulo LIKE ? OR descricao LIKE ? OR solicitante LIKE ? OR categoria LIKE ?)');
      const termo = `%${busca.trim()}%`;
      params.push(termo, termo, termo, termo);
    }

    const direcao = ordem.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    const whereClause = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';
    const sql = `SELECT * FROM chamados ${whereClause} ORDER BY criado_em ${direcao}, id ${direcao}`;

    const chamados = await all(sql, params);
    res.status(200).json(chamados);
  } catch (err) {
    next(err);
  }
}

async function obterResumo(_req, res, next) {
  try {
    const resumo = await get(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'aberto' THEN 1 ELSE 0 END) AS abertos,
        SUM(CASE WHEN status = 'em_andamento' THEN 1 ELSE 0 END) AS em_andamento,
        SUM(CASE WHEN status = 'resolvido' THEN 1 ELSE 0 END) AS resolvidos
      FROM chamados
    `);

    res.status(200).json({
      total: resumo?.total || 0,
      abertos: resumo?.abertos || 0,
      em_andamento: resumo?.em_andamento || 0,
      resolvidos: resumo?.resolvidos || 0,
    });
  } catch (err) {
    next(err);
  }
}

async function buscarChamadoPorId(req, res, next) {
  try {
    const { id } = req.params;
    const chamado = await get('SELECT * FROM chamados WHERE id = ?', [id]);

    if (!chamado) {
      return res.status(404).json({ erro: 'Chamado não encontrado.' });
    }

    res.status(200).json(chamado);
  } catch (err) {
    next(err);
  }
}

async function criarChamado(req, res, next) {
  try {
    const {
      titulo,
      descricao,
      solicitante,
      categoria,
      prioridade = 'media',
      status = 'aberto',
    } = req.body;

    if (!titulo?.trim() || !descricao?.trim() || !solicitante?.trim() || !categoria?.trim()) {
      return res.status(400).json({
        erro: 'Os campos titulo, descricao, solicitante e categoria são obrigatórios.',
      });
    }

    if (!PRIORIDADES_VALIDAS.includes(prioridade)) {
      return res.status(400).json({ erro: 'Prioridade deve ser baixa, media ou alta.' });
    }

    if (!STATUS_VALIDOS.includes(status)) {
      return res.status(400).json({ erro: 'Status deve ser aberto, em_andamento ou resolvido.' });
    }

    const resultado = await run(
      `INSERT INTO chamados (titulo, descricao, solicitante, categoria, prioridade, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [titulo.trim(), descricao.trim(), solicitante.trim(), categoria.trim(), prioridade, status]
    );

    const novoChamado = await get('SELECT * FROM chamados WHERE id = ?', [resultado.id]);
    emitirEventoChamado('chamado:criado', novoChamado);
    res.status(201).json(novoChamado);
  } catch (err) {
    next(err);
  }
}

async function atualizarChamado(req, res, next) {
  try {
    const { id } = req.params;
    const existente = await get('SELECT * FROM chamados WHERE id = ?', [id]);

    if (!existente) {
      return res.status(404).json({ erro: 'Chamado não encontrado.' });
    }

    const titulo = req.body.titulo ?? existente.titulo;
    const descricao = req.body.descricao ?? existente.descricao;
    const solicitante = req.body.solicitante ?? existente.solicitante;
    const categoria = req.body.categoria ?? existente.categoria;
    const prioridade = req.body.prioridade ?? existente.prioridade;
    const status = req.body.status ?? existente.status;

    if (!titulo?.trim() || !descricao?.trim() || !solicitante?.trim() || !categoria?.trim()) {
      return res.status(400).json({
        erro: 'Os campos titulo, descricao, solicitante e categoria não podem ficar vazios.',
      });
    }

    if (!PRIORIDADES_VALIDAS.includes(prioridade)) {
      return res.status(400).json({ erro: 'Prioridade deve ser baixa, media ou alta.' });
    }

    if (!STATUS_VALIDOS.includes(status)) {
      return res.status(400).json({ erro: 'Status deve ser aberto, em_andamento ou resolvido.' });
    }

    await run(
      `UPDATE chamados
       SET titulo = ?, descricao = ?, solicitante = ?, categoria = ?, prioridade = ?, status = ?, atualizado_em = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [titulo.trim(), descricao.trim(), solicitante.trim(), categoria.trim(), prioridade, status, id]
    );

    const atualizado = await get('SELECT * FROM chamados WHERE id = ?', [id]);
    emitirEventoChamado('chamado:atualizado', atualizado);
    res.status(200).json(atualizado);
  } catch (err) {
    next(err);
  }
}

async function atualizarStatusChamado(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!STATUS_VALIDOS.includes(status)) {
      return res.status(400).json({ erro: 'Status deve ser aberto, em_andamento ou resolvido.' });
    }

    const existente = await get('SELECT * FROM chamados WHERE id = ?', [id]);
    if (!existente) {
      return res.status(404).json({ erro: 'Chamado não encontrado.' });
    }

    await run(
      `UPDATE chamados SET status = ?, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?`,
      [status, id]
    );

    const atualizado = await get('SELECT * FROM chamados WHERE id = ?', [id]);
    emitirEventoChamado('chamado:atualizado', atualizado);
    res.status(200).json(atualizado);
  } catch (err) {
    next(err);
  }
}

async function excluirChamado(req, res, next) {
  try {
    const { id } = req.params;
    const resultado = await run('DELETE FROM chamados WHERE id = ?', [id]);

    if (resultado.changes === 0) {
      return res.status(404).json({ erro: 'Chamado não encontrado.' });
    }

    emitirEventoChamado('chamado:excluido', { id: Number(id) });
    res.status(200).json({ mensagem: 'Chamado excluído com sucesso.' });
  } catch (err) {
    next(err);
  }
}

function formatarChamadoPortal(chamado) {
  if (!chamado) return null;
  return {
    id: chamado.id,
    titulo: chamado.titulo,
    descricao: chamado.descricao,
    solicitante: chamado.solicitante,
    categoria: chamado.categoria,
    prioridade: chamado.prioridade,
    status: chamado.status,
    criado_em: chamado.criado_em,
    atualizado_em: chamado.atualizado_em,
  };
}

async function criarChamadoPortal(req, res, next) {
  try {
    const cliente = req.clienteSessao;
    const { titulo, descricao, solicitante, categoria, prioridade = 'media' } = req.body || {};

    const solicitanteFinal =
      String(solicitante || '').trim() ||
      (cliente?.setor ? `${cliente.nome} (${cliente.setor})` : cliente?.nome || '');

    if (!titulo?.trim() || !descricao?.trim() || !solicitanteFinal || !categoria?.trim()) {
      return res.status(400).json({
        erro: 'Preencha nome/setor, categoria, título e descrição do problema.',
      });
    }

    if (
      titulo.trim().length > LIMITE_TITULO ||
      solicitanteFinal.length > LIMITE_SOLICITANTE ||
      categoria.trim().length > LIMITE_CATEGORIA ||
      descricao.trim().length > LIMITE_DESCRICAO
    ) {
      return res.status(400).json({
        erro: 'Um ou mais campos excederam o tamanho máximo permitido.',
      });
    }

    if (!PRIORIDADES_VALIDAS.includes(prioridade)) {
      return res.status(400).json({ erro: 'Prioridade deve ser baixa, media ou alta.' });
    }

    // Chamados vindos do Portal do Solicitante sempre entram na fila como "aberto" e vinculados ao cliente logado
    const resultado = await run(
      `INSERT INTO chamados (titulo, descricao, solicitante, categoria, prioridade, status, usuario_id)
       VALUES (?, ?, ?, ?, ?, 'aberto', ?)`,
      [titulo.trim(), descricao.trim(), solicitanteFinal, categoria.trim(), prioridade, cliente.id]
    );

    const novoChamado = await get('SELECT * FROM chamados WHERE id = ?', [resultado.id]);
    emitirEventoChamado('chamado:criado', novoChamado);
    res.status(201).json(formatarChamadoPortal(novoChamado));
  } catch (err) {
    next(err);
  }
}

async function listarMeusChamadosPortal(req, res, next) {
  try {
    const clienteId = req.clienteSessao.id;
    const chamados = await all(
      `SELECT * FROM chamados
       WHERE usuario_id = ?
       ORDER BY criado_em DESC, id DESC
       LIMIT 50`,
      [clienteId]
    );
    res.status(200).json(chamados.map(formatarChamadoPortal));
  } catch (err) {
    next(err);
  }
}

async function buscarChamadoPortalPorId(req, res, next) {
  try {
    const idNum = Number(req.params.id);
    if (!Number.isInteger(idNum) || idNum <= 0) {
      return res.status(400).json({ erro: 'Número de protocolo inválido.' });
    }

    const chamado = await get(
      'SELECT * FROM chamados WHERE id = ? AND usuario_id = ?',
      [idNum, req.clienteSessao.id]
    );
    if (!chamado) {
      return res.status(404).json({ erro: 'Protocolo não encontrado na sua conta.' });
    }

    res.status(200).json(formatarChamadoPortal(chamado));
  } catch (err) {
    next(err);
  }
}

async function consultarChamadosPortal(req, res, next) {
  try {
    const termo = String(req.query.busca || req.query.solicitante || '').trim();
    const clienteId = req.clienteSessao.id;

    if (!termo) {
      const todos = await all(
        `SELECT * FROM chamados
         WHERE usuario_id = ?
         ORDER BY criado_em DESC, id DESC
         LIMIT 50`,
        [clienteId]
      );
      return res.status(200).json(todos.map(formatarChamadoPortal));
    }

    const like = `%${termo}%`;
    const chamados = await all(
      `SELECT * FROM chamados
       WHERE usuario_id = ?
         AND (titulo LIKE ? OR descricao LIKE ? OR categoria LIKE ? OR solicitante LIKE ?)
       ORDER BY criado_em DESC, id DESC
       LIMIT 50`,
      [clienteId, like, like, like, like]
    );

    res.status(200).json(chamados.map(formatarChamadoPortal));
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listarChamados,
  obterResumo,
  buscarChamadoPorId,
  criarChamado,
  atualizarChamado,
  atualizarStatusChamado,
  excluirChamado,
  criarChamadoPortal,
  listarMeusChamadosPortal,
  buscarChamadoPortalPorId,
  consultarChamadosPortal,
};
