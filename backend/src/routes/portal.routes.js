const express = require('express');
const chamadosController = require('../controllers/chamados.controller');
const { conectarEventosPortal } = require('../utils/realtime');

const router = express.Router();

// Stream SSE seguro para o cliente autenticado acompanhar seus protocolos ao vivo
router.get('/eventos', conectarEventosPortal);

// Lista automática dos chamados do cliente autenticado
router.get('/meus-chamados', chamadosController.listarMeusChamadosPortal);

// Consulta restrita aos chamados do cliente autenticado (por protocolo #ID ou termo)
router.get('/chamados', chamadosController.consultarChamadosPortal);
router.get('/chamados/:id', chamadosController.buscarChamadoPortalPorId);

// Abertura de novo chamado vinculada ao usuário autenticado (força status inicial "aberto")
router.post('/chamados', chamadosController.criarChamadoPortal);

module.exports = router;
