const MAX_CLIENTES_SSE = 200;
const HEARTBEAT_MS = 25000;

const clientesEquipe = new Set();
const clientesPortal = new Set();

function escreverEvento(res, tipo, dados) {
  const payload = JSON.stringify(dados);
  res.write(`event: ${tipo}\n`);
  res.write(`data: ${payload}\n\n`);
}

function criarHandlerSSE(conjunto) {
  return function conectarEventos(req, res) {
    if (clientesEquipe.size + clientesPortal.size >= MAX_CLIENTES_SSE) {
      return res.status(503).json({ erro: 'Limite de conexões em tempo real atingido.' });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    conjunto.add(res);
    escreverEvento(res, 'conectado', { ok: true, timestamp: Date.now() });

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch (_err) {
        clearInterval(heartbeat);
        conjunto.delete(res);
      }
    }, HEARTBEAT_MS);

    req.on('close', () => {
      clearInterval(heartbeat);
      conjunto.delete(res);
    });
  };
}

const conectarEventosEquipe = criarHandlerSSE(clientesEquipe);
const conectarEventosPortal = criarHandlerSSE(clientesPortal);

function emitirPara(conjunto, tipo, dados) {
  for (const res of conjunto) {
    try {
      escreverEvento(res, tipo, dados);
    } catch (_err) {
      conjunto.delete(res);
    }
  }
}

function emitirEventoChamado(tipo, chamado) {
  // Painel da equipe recebe dados completos para atualizar o Kanban instantaneamente
  emitirPara(clientesEquipe, tipo, chamado);

  // Portal do cliente recebe apenas metadados mínimos (sem vazar título/descrição de terceiros)
  const resumoSeguro = {
    id: Number(chamado.id),
    status: chamado.status || null,
    prioridade: chamado.prioridade || null,
    atualizado_em: chamado.atualizado_em || null,
  };
  emitirPara(clientesPortal, tipo, resumoSeguro);
}

module.exports = {
  conectarEventosEquipe,
  conectarEventosPortal,
  emitirEventoChamado,
};
