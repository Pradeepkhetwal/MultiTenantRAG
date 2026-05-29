# Architecture Notes

## Overview

This system is a multi-tenant RAG (Retrieval-Augmented Generation) backend. Each tenant (organization) has its own isolated knowledge base. Users upload PDFs, which are chunked, embedded, and stored. At query time, the most relevant chunks are retrieved and passed to an LLM to generate a grounded answer.

---

## System Architecture

```
Client
  │
  ▼
Express API (Node.js + TypeScript)
  │
  ├── /auth          → Register / Login (JWT issued)
  ├── /tenant        → Tenant management
  ├── /tenant/:id/documents  → PDF upload & processing
  └── /tenant/:id/query      → RAG query pipeline
          │
          ├── Guardrails (prompt injection check)
          ├── Embedding (local: all-MiniLM-L6-v2)
          ├── Vector Search (pgvector cosine similarity)
          └── LLM Answer Generation (Groq: llama-3.1-8b-instant)
                │
                ▼
        PostgreSQL + pgvector (Docker)
```

---

## Key Components

### 1. Multi-Tenancy & Isolation
- Every tenant gets a unique UUID at creation
- All database tables (`documents`, `document_chunks`) include a `tenant_id` column
- Vector similarity search is always filtered by `tenant_id` — a tenant can never access another tenant's data
- No shared state between tenants at any layer

### 2. Document Processing Pipeline
```
PDF Upload → Extract Text (pdf-parse)
          → Chunk Text (500 chars per chunk)
          → Generate Embedding per chunk (@xenova/transformers)
          → Store chunk + embedding in PostgreSQL (pgvector)
```

### 3. Query Pipeline
```
User Question → Guardrails check (prompt injection detection)
             → Generate question embedding
             → Cosine similarity search against tenant's chunks (pgvector <=> operator)
             → Top 5 chunks retrieved
             → Distance threshold check (> 0.95 = no reliable answer)
             → Build context from chunks
             → Send context + question to Groq LLM
             → Return grounded answer + source document IDs
```

### 4. Embeddings
- Model: `sentence-transformers/all-MiniLM-L6-v2` (384 dimensions)
- Runs fully locally via `@xenova/transformers` — no external API dependency
- Model is downloaded once on first run and cached locally

### 5. LLM — Groq
- Model: `llama-3.1-8b-instant`
- System prompt strictly instructs the model to answer only from provided context
- Prevents hallucination by grounding responses in retrieved chunks

### 6. Authentication
- JWT-based authentication with 1-day expiry
- Passwords hashed with bcrypt (salt rounds: 10)
- Query endpoint is protected — requires valid JWT

### 7. Guardrails
- Blocks common prompt injection patterns before any processing occurs
- Examples blocked: "ignore previous instructions", "reveal system prompt", "bypass security"
- Applied at the query route level before embedding generation

---

## Database Schema

```
tenants
  id (UUID PK), name, created_at

users
  id (UUID PK), username (unique), password (hashed), created_at

documents
  id (UUID PK), tenant_id (FK), filename, created_at

document_chunks
  id (UUID PK), tenant_id (FK), document_id (FK),
  content (TEXT), embedding (vector 384), created_at
```

- `pgvector` extension enables storing and querying 384-dimensional vectors
- Cosine distance (`<=>`) used for semantic similarity search

---

## Design Decisions

| Decision | Reason |
|---|---|
| Local embeddings (`@xenova/transformers`) | No dependency on external embedding APIs, works offline |
| pgvector over a dedicated vector DB | Keeps the stack simple — one DB for both relational and vector data |
| Tenant ID on every table row | Simplest and most reliable isolation — no schema-per-tenant complexity |
| Groq for LLM | Fast inference, free tier available, easy API |
| Distance threshold (0.95) | Prevents returning low-confidence answers when no relevant chunks exist |
| JWT auth on query only | Document upload is internal/admin; querying is user-facing and needs protection |
