const express = require('express');
const chamadosController = require('../controllers/chamados.controller');
const { conectarEventosEquipe } = require('../utils/realtime');

const router = express.Router();

// Rotas fixas (/resumo e /eventos) devem permanecer declaradas antes de /:id no Express
router.get('/resumo', chamadosController.obterResumo);
router.get('/eventos', conectarEventosEquipe);
router.get('/', chamadosController.listarChamados);
router.get('/:id', chamadosController.buscarChamadoPorId);
router.post('/', chamadosController.criarChamado);
router.put('/:id', chamadosController.atualizarChamado);
router.patch('/:id/status', chamadosController.atualizarStatusChamado);
router.delete('/:id', chamadosController.excluirChamado);

module.exports = router;
