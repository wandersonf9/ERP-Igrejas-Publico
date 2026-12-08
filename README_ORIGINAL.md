# ERP IGREJAS API + WEB

Sistema inicial para gestão de igrejas com:

- API em TypeScript + PostgreSQL.
- Autenticação por sessão (token bearer).
- Primeira interface web em React para login e visão operacional inicial.

## Funcionalidades atuais

- Cadastro e listagem de congregações.
- Cadastro e busca de pessoas.
- Registro de consentimentos (`email`, `sms`, `whatsapp`) com auditoria.
- Usuários com papéis: `admin`, `secretaria`, `pastoral`, `financeiro`.
- Escopo `global` ou por `congregation`.
- Sessões com login, logout e limpeza automática.
- Dashboard web inicial com:
  - login,
  - perfil autenticado,
  - congregações,
  - pessoas (com busca),
  - últimos eventos de auditoria (quando permitido).

## Requisitos

- Node.js 22.18+.
- PostgreSQL acessível via `DATABASE_URL`.

## Configuração

Variáveis de ambiente da API:

- `DATABASE_URL` (obrigatória)
- `PORT` (opcional, padrão `3000`)
- `SESSION_TTL_HOURS` (opcional, padrão `24`)
- `SESSION_CLEANUP_INTERVAL_MINUTES` (opcional, padrão `15`)

Copie de `.env.example` para `.env` e ajuste o banco.

## Instalação

```bash
npm install
npm run install:web
```

## Executar em desenvolvimento

Em um terminal (API):

```bash
npm run dev
```

Em outro terminal (Web):

```bash
npm run dev:web
```

A API sobe em `http://localhost:3000` e o frontend em `http://localhost:5173`.

## Build

```bash
npm run build
npm run build:web
```

## Seed inicial (recomendado)

Com `DATABASE_URL` configurada:

```bash
npm run seed
```

Credenciais padrão criadas pelo seed:

- Admin: `admin@igreja.org` / `Admin@123456`
- Secretaria: `secretaria@igreja.org` / `Secretaria@123456`

## Fluxo inicial de autenticação (API)

1. `POST /api/auth/register-admin` (somente se não existir usuário).
2. `POST /api/auth/login`.
3. Enviar `Authorization: Bearer <accessToken>` nas rotas protegidas.

## Rotas principais

### Públicas

- `GET /health`
- `POST /api/auth/register-admin`
- `POST /api/auth/login`

### Protegidas

- `GET /api/auth/me`
- `POST /api/auth/logout`
- `POST /api/auth/logout-all`
- `GET /api/audit-events?limit=50&eventType=...&actorUserId=...&from=<ISO>&to=<ISO>` (somente `admin` global)
- `GET /api/congregations`
- `POST /api/congregations` (escopo global)
- `POST /api/users` (somente `admin`)
- `GET /api/people?search=<texto>`
- `POST /api/people`
- `POST /api/people/:personId/consents`

## Estrutura principal

- `src/index.ts`
- `src/repositorios/armazenamento-postgres.ts`
- `src/seguranca/senha.ts`
- `src/seguranca/token-sessao.ts`
- `src/banco_dados/migracoes.ts`
- `web/src/App.tsx`
- `web/src/api.ts`

## Teste manual

Use `docs/api-exemplos.http` para validar a API por requisição.

## Documentação detalhada

- Visão completa da arquitetura e de cada parte do sistema: `docs/sistema.md`
- Exemplos práticos de chamadas HTTP: `docs/api-exemplos.http`
- Diretrizes visuais e branding: `docs/branding.md`

