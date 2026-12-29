# Nexus Desk

Sistema de gestão de chamados técnicos desenvolvido em duas camadas independentes no mesmo repositório (**Frontend** em HTML/CSS/JavaScript puro e **Backend** RESTful em Node.js + Express.js + SQLite).

## Estrutura do Projeto

```text
Projeto/
├── .vscode/
│   └── settings.json          
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   │   └── chamados.controller.js
│   │   ├── database/
│   │   │   └── database.js    
│   │   ├── routes/
│   │   │   └── chamados.routes.js
│   │   └── server.js         
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   ├── api.js             
│   │   └── app.js            
│   └── index.html
├── .gitignore
├── nexus-desk.code-workspace  
└── README.md
```

## Como abrir no VS Code

1. Abra o **VS Code** e selecione **Arquivo → Abrir Pasta** apontando para esta pasta (`Projeto`), ou abra diretamente o arquivo `nexus-desk.code-workspace`.
2. Alternativamente, no terminal dentro desta pasta, execute:
   ```powershell
   code .
   ```

## Como executar o projeto

### Execução local (porta única `3000`)
> Requer **Node.js** (v22.5+, utiliza `node:sqlite` nativo).

```powershell
cd backend
npm.cmd install
node src\server.js
```

O servidor sobe em `http://localhost:3000` (bind seguro em `127.0.0.1`), servindo **frontend + API REST (`/api`)** na mesma porta e criando automaticamente o banco SQLite e a tabela `chamados`.

### Hospedagem / Demonstração via Túnel HTTPS (Cloudflare Tunnel)
1. Configure `backend/.env` a partir de `backend/.env.example` (mantenha `TRUST_PROXY=true` para túneis e preencha `APP_USER` / `APP_PASS` caso queira proteger a demonstração com senha HTTP Basic Auth).
2. Dê duplo clique em **`iniciar-hospedagem.cmd`** (ou execute `.\iniciar-hospedagem.ps1` na raiz do projeto) para iniciar automaticamente o servidor e abrir o túnel `cloudflared` com URL pública `https://*.trycloudflare.com`.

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
