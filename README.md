# Esteira de Contratos de Aluguel (Rental Pipeline API)

Esta é a implementação do desafio técnico **Esteira de Contratos de Aluguel** para a Auxiliadora Predial. O objetivo é gerenciar o fluxo de locação de imóveis desde a intenção inicial até a ativação final do contrato.

---

## 🛠️ Tecnologias Utilizadas

- **Runtime & Linguagem**: Node.js v20, TypeScript
- **Framework Web**: Express
- **Banco de Dados**: PostgreSQL 15
- **ORM / Query Builder**: Drizzle ORM (ótimo alinhamento com TypeScript e programação funcional)
- **Testes**: Vitest + Supertest (TDD)
- **Containerização**: Docker & Docker Compose

---

## 🚀 Arquitetura & Decisões de Design

### 1. Programação Funcional (Functional Programming)
As regras de negócio da máquina de estados foram modeladas utilizando funções puras e sem efeitos colaterais. O estado de transição retorna um tipo algébrico `Result<T, E>` em vez de lançar exceções tradicionais. Veja os detalhes em [`src/domain/state-machine.ts`](file:///Users/pedroxbrs/TestAuxi/src/domain/state-machine.ts).

### 2. Controle de Concorrência (Race Condition Prevention)
Para garantir que duas requisições simultâneas no mesmo milissegundo não criem propostas para o mesmo imóvel "Disponível":
- **Bloqueio de Criação (Pessimistic Write Lock)**: Na rota `POST /proposals`, abrimos uma transação de banco de dados e executamos uma busca `SELECT ... FOR UPDATE` no imóvel associado. Isso bloqueia a linha do imóvel de forma exclusiva. Se outra requisição simultânea tentar ler a mesma linha com `FOR UPDATE`, ela aguardará a primeira transação ser concluída.
- **Controle de Estados (Optimistic Concurrency Control - OCC)**: Nas transições de status da proposta, usamos controle de versão (`version = version + 1`). Qualquer transição de status verifica a versão atual e incrementa de forma otimista.

### 3. Arquitetura Orientada a Eventos (EDA)
Ao atualizar estados da proposta, disparamos eventos assíncronos:
- `proposal.statusChanged`: Um listener captura e grava no banco a trilha de auditoria (`proposal_status_history`).
- `proposal.activated`: Ao atingir o status final `ATIVO`, um listener simula uma chamada REST enviando os dados do contrato assinado para o sistema financeiro do condomínio.

---

## 🏗️ Modelagem do Banco de Dados

Cinco tabelas estruturadas com PostgreSQL:
- **owners**: Cadastro de proprietários de imóveis.
- **clients**: Cadastro de inquilinos/clientes.
- **properties**: Cadastro de imóveis contendo status (`AVAILABLE`, `IN_NEGOTIATION`, `RENTED`).
- **proposals**: Propostas de locação contendo status (`NOVA`, `ANALISE_CREDITO`, `CONTRATO_EMITIDO`, `ASSINADO`, `ATIVO`, `REPROVADA`, `CANCELADA`).
- **proposal_status_history**: Audit trail de transições de status.

---

## ⚙️ Como Executar a Aplicação

### Pré-requisitos
- Node.js instalado localmente (v20+)
- Docker e Docker Compose rodando na máquina.

### Passo 1: Subir o Banco de Dados (PostgreSQL) via Docker
```bash
docker compose up -d db
```

### Passo 2: Instalar Dependências
```bash
npm install
```

### Passo 3: Rodar as Migrações do Banco de Dados
```bash
npm run db:migrate
```

### Passo 4: Popular o Banco de Dados com Dados Fictícios (Seed)
```bash
npm run db:seed
```

### Passo 5: Iniciar o Servidor de Desenvolvimento
```bash
npm run dev
```
O servidor estará rodando em [http://localhost:3000](http://localhost:3000).

---

## 🧪 Rodando os Testes (TDD)

Executa toda a suíte de testes (testes de unidade da máquina de estados, testes de integração da API e testes de concorrência com 50 requisições simultâneas):
```bash
npm run test
```

---

## 🔗 Endpoints da API

### 1. Criar Proprietário (`POST /owners`)
```bash
curl -X POST http://localhost:3000/owners \
  -H "Content-Type: application/json" \
  -d '{"name": "Maria Silva", "email": "maria.silva@owner.com"}'
```

### 2. Criar Cliente/Inquilino (`POST /clients`)
```bash
curl -X POST http://localhost:3000/clients \
  -H "Content-Type: application/json" \
  -d '{"name": "Ana Oliveira", "email": "ana.oliveira@tenant.com"}'
```

### 3. Criar Imóvel (`POST /properties`)
```bash
curl -X POST http://localhost:3000/properties \
  -H "Content-Type: application/json" \
  -d '{"ownerId": "<OWNER_UUID>", "code": "AP1005", "address": "Av. Paulista, 1200"}'
```

### 4. Iniciar Proposta de Locação (`POST /proposals`)
*Bloqueia o imóvel, alterando o status dele para `IN_NEGOTIATION`.*
```bash
curl -X POST http://localhost:3000/proposals \
  -H "Content-Type: application/json" \
  -d '{"propertyId": "<PROPERTY_UUID>", "clientId": "<CLIENT_UUID>"}'
```

### 5. Atualizar Status da Proposta (`PATCH /proposals/:id/status`)
*Respeita a máquina de estados (NOVA -> ANALISE_CREDITO -> CONTRATO_EMITIDO -> ASSINADO -> ATIVO).*
```bash
curl -X PATCH http://localhost:3000/proposals/<PROPOSAL_UUID>/status \
  -H "Content-Type: application/json" \
  -d '{"status": "ANALISE_CREDITO"}'
```

### 6. Histórico/Trilha de Auditoria (`GET /proposals/:id/history`)
```bash
curl http://localhost:3000/proposals/<PROPOSAL_UUID>/history
```
