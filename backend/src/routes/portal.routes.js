const express = require('express');
const chamadosController = require('../controllers/chamados.controller');
const { conectarEventosPortal } = require('../utils/realtime');

const router = express.Router();

// Stream SSE seguro (apenas metadados de status/ID) para acompanhamento ao vivo no Portal
router.get('/eventos', conectarEventosPortal);

// Consulta restrita ao cliente (por nome do solicitante ou por protocolo #ID)
router.get('/chamados', chamadosController.consultarChamadosPortal);
router.get('/chamados/:id', chamadosController.buscarChamadoPortalPorId);

// Abertura de novo chamado pelo cliente (força status inicial "aberto")
router.post('/chamados', chamadosController.criarChamadoPortal);

module.exports = router;
