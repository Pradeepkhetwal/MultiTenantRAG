# Multi-Tenant RAG System

A backend RAG (Retrieval-Augmented Generation) system that allows multiple organizations to upload and query their own knowledge base with strict tenant isolation.

## Tech Stack

- **Runtime**: Node.js + TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with pgvector extension (Docker)
- **Embeddings**: `@xenova/transformers` — runs locally using `all-MiniLM-L6-v2`
- **LLM**: Groq API (`llama-3.1-8b-instant`)
- **Auth**: JWT + bcrypt
- **PDF Parsing**: pdf-parse

---

## Prerequisites

- Node.js v18+
- Docker Desktop
- Groq API Key → https://console.groq.com

---

## Setup Instructions

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd multi-tenant-rag
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the root:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=5433
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=ragdb

JWT_SECRET=your_jwt_secret_here

GROQ_API_KEY=your_groq_api_key_here
```

### 4. Start the database

```bash
docker-compose up -d
```

This starts a PostgreSQL 16 container with the pgvector extension on port `5433`.

### 5. Run database migrations

Connect to the database and run the following SQL:

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE tenants (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE users (
  id UUID PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE documents (
  id UUID PRIMARY KEY,
  tenant_id UUID REFERENCES tenants(id),
  filename TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE document_chunks (
  id UUID PRIMARY KEY,
  tenant_id UUID REFERENCES tenants(id),
  document_id UUID REFERENCES documents(id),
  content TEXT NOT NULL,
  embedding vector(384),
  created_at TIMESTAMP DEFAULT NOW()
);
```

### 6. Start the server

```bash
npm run dev
```

Server runs on `http://localhost:3000`

---

## API Endpoints

### Health Check

```
GET /health
```

### Auth

```
POST /auth/register       - Register a new user
POST /auth/login          - Login and receive JWT token
```

### Tenants

```
POST /tenant              - Create a new tenant
GET  /tenant/:id          - Get tenant by ID
```

### Documents

```
POST /tenant/:tenantId/documents    - Upload a PDF document (multipart/form-data, field: "file")
```

### Query

```
POST /tenant/:tenantId/query        - Query the knowledge base (requires JWT)
Body: { "question": "your question here" }
```

---

## Example Usage

**1. Create a tenant**

```bash
curl -X POST http://localhost:3000/tenant \
  -H "Content-Type: application/json" \
  -d '{"name": "Acme Corp"}'
```

**2. Upload a document**

```bash
curl -X POST http://localhost:3000/tenant/<tenantId>/documents \
  -F "file=@document.pdf"
```

**3. Register & login**

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username": "user1", "password": "password123"}'

curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "user1", "password": "password123"}'
```

**4. Query the knowledge base**

```bash
curl -X POST http://localhost:3000/tenant/<tenantId>/query \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"question": "What is the refund policy?"}'
```
