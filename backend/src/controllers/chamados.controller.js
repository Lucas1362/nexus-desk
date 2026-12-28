const { all, get, run } = require('../database/database');

const PRIORIDADES_VALIDAS = ['baixa', 'media', 'alta'];
const STATUS_VALIDOS = ['aberto', 'em_andamento', 'resolvido'];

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

    res.status(200).json({ mensagem: 'Chamado excluído com sucesso.' });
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
};
