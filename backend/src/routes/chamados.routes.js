const express = require('express');
const chamadosController = require('../controllers/chamados.controller');

const router = express.Router();

// Rota /resumo deve permanecer declarada antes de /:id no Express
router.get('/resumo', chamadosController.obterResumo);
router.get('/', chamadosController.listarChamados);
router.get('/:id', chamadosController.buscarChamadoPorId);
router.post('/', chamadosController.criarChamado);
router.put('/:id', chamadosController.atualizarChamado);
router.patch('/:id/status', chamadosController.atualizarStatusChamado);
router.delete('/:id', chamadosController.excluirChamado);

module.exports = router;
