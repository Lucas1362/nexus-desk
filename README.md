# Nexus Desk

Sistema de gestão de chamados técnicos desenvolvido em duas camadas independentes no mesmo repositório (**Frontend** em HTML/CSS/JavaScript puro e **Backend** RESTful em Node.js + Express.js + SQLite).

## Estrutura do Projeto

```text
Projeto/
├── .vscode/
│   └── settings.json          # Configurações recomendadas para o VS Code
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   │   └── chamados.controller.js
│   │   ├── database/
│   │   │   └── database.js    # Conexão SQLite e criação automática da tabela chamados
│   │   ├── routes/
│   │   │   └── chamados.routes.js
│   │   └── server.js          # Ponto de entrada da API REST (Express + CORS)
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   ├── api.js             # Consumo dos endpoints /api/chamados
│   │   └── app.js             # Estados visuais, validações e eventos
│   └── index.html
├── .gitignore
├── nexus-desk.code-workspace  # Atalho para abrir o projeto no VS Code
└── README.md
```

## Como abrir no VS Code

1. Abra o **VS Code** e selecione **Arquivo → Abrir Pasta** apontando para esta pasta (`Projeto`), ou abra diretamente o arquivo `nexus-desk.code-workspace`.
2. Alternativamente, no terminal dentro desta pasta, execute:
   ```powershell
   code .
   ```

## Como executar o projeto

### Backend (API REST)
> Requer **Node.js** (v18+) instalado.

```powershell
cd backend
npm install
npm start
```

A API sobe por padrão em `http://localhost:3000/api` e cria automaticamente o arquivo SQLite e a tabela `chamados` na inicialização.

### Frontend
Abra `frontend/index.html` no navegador ou utilize a extensão **Live Server** no VS Code.

## Endpoints da API (`/api`)

| Método | Endpoint | Responsabilidade |
| --- | --- | --- |
| `GET` | `/api/chamados` | Listar chamados (suporta `?status=&prioridade=&busca=&ordem=`) |
| `GET` | `/api/chamados/resumo` | Retornar métricas `{ total, abertos, em_andamento, resolvidos }` |
| `GET` | `/api/chamados/:id` | Visualizar detalhes de um chamado |
| `POST` | `/api/chamados` | Cadastrar novo chamado (`201 Created`) |
| `PUT` | `/api/chamados/:id` | Editar informações de um chamado |
| `PATCH` | `/api/chamados/:id/status` | Alterar apenas o status do chamado |
| `DELETE` | `/api/chamados/:id` | Excluir um chamado |
