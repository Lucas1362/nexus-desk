const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(__dirname, 'nexus_desk.sqlite');

const db = new DatabaseSync(DB_PATH);

const CREATE_USUARIOS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    setor TEXT NOT NULL DEFAULT '',
    matricula TEXT NOT NULL DEFAULT '',
    senha_hash TEXT NOT NULL,
    perfil TEXT NOT NULL CHECK (perfil IN ('cliente', 'suporte')),
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`;

const CREATE_CHAMADOS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS chamados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    descricao TEXT NOT NULL,
    solicitante TEXT NOT NULL,
    categoria TEXT NOT NULL,
    prioridade TEXT NOT NULL DEFAULT 'media' CHECK (prioridade IN ('baixa', 'media', 'alta')),
    status TEXT NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'em_andamento', 'resolvido')),
    usuario_id INTEGER,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`;

async function inicializarBanco() {
  db.exec(CREATE_USUARIOS_TABLE_SQL);
  db.exec(CREATE_CHAMADOS_TABLE_SQL);

  // Migração segura para bancos já existentes sem a coluna usuario_id
  const colunas = db.prepare('PRAGMA table_info(chamados)').all();
  const temUsuarioId = colunas.some((col) => col.name === 'usuario_id');
  if (!temUsuarioId) {
    db.exec('ALTER TABLE chamados ADD COLUMN usuario_id INTEGER');
  }
}

async function run(sql, params = []) {
  const stmt = db.prepare(sql);
  const result = stmt.run(...params);
  return {
    id: Number(result.lastInsertRowid),
    changes: Number(result.changes),
  };
}

async function get(sql, params = []) {
  const stmt = db.prepare(sql);
  return stmt.get(...params);
}

async function all(sql, params = []) {
  const stmt = db.prepare(sql);
  return stmt.all(...params);
}

module.exports = {
  db,
  inicializarBanco,
  run,
  get,
  all,
};
