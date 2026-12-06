# Personal AI Agent

A full-stack personal assistant built with **Next.js, Fastify, LangGraph, PostgreSQL, and pgvector**. It brings conversation history, personal memory, document knowledge, and practical tools into one workspace.

> A portfolio project demonstrating an end-to-end AI agent: from the chat interface and API to retrieval, tool execution, persistence, and streaming.

**Architecture and workflow:** [Detailed Mermaid diagrams](docs/agent-diagrams.md) · [Architecture overview](docs/architecture.md)

## Features

- **Streaming chat:** receive assistant tokens and tool activity through Server-Sent Events (SSE).
- **Conversation management:** create, select, browse, and delete saved conversations.
- **Personal memory:** extract durable facts, goals, and preferences from user messages, then retrieve relevant memories in later conversations.
- **Document knowledge:** upload PDF, TXT, and Markdown files; extract text, split it into overlapping chunks, generate embeddings, and search relevant passages.
- **Agent tools:** calculate values, check local time, search the public web, search uploaded files, and create/list/complete reminders.
- **Persistent backend:** store users, conversations, memories, documents, run history, and reminders in PostgreSQL; use pgvector for semantic retrieval.
- **Run management:** cancel active runs and replay sequenced run events after reconnecting.
- **Operational visibility:** expose Prometheus metrics and structured logs.

## How the agent works

For each message, the API validates the request and conversation ownership, saves the user message, and starts an agent run. The LangGraph workflow loads recent conversation history, retrieves relevant memories and document passages, and asks the LLM to respond. If the model requests a tool, the runtime validates the call, executes it under the tool policy, and returns the result to the model. The final answer is saved and streamed back to the UI.

The detailed workflow, data relationships, memory lifecycle, document RAG, streaming, and tool-call diagrams are in **[docs/agent-diagrams.md](docs/agent-diagrams.md)**. GitHub renders those Mermaid diagrams; this README stays focused on the project and how to run it.

## Tools

| Tool | What it does | Configuration |
| --- | --- | --- |
| `calculate` | Arithmetic, powers, modulo, and percentages | None |
| `get_current_time` | Reports time in an IANA time zone; defaults to `Africa/Cairo` | None |
| `search_web` | Read-only web search that returns source URLs and snippets | `TAVILY_API_KEY` |
| `search_user_documents` | Finds relevant excerpts in the current user's uploaded documents | Indexed documents |
| `create_reminder` | Saves a reminder for the current user | PostgreSQL |
| `list_reminders` | Lists the current user's reminders | PostgreSQL |
| `complete_reminder` | Marks one of the current user's reminders complete | PostgreSQL |

## Technology

- **Frontend:** Next.js App Router, React 19, TypeScript, Tailwind CSS, TanStack Query.
- **API:** Fastify, TypeScript, Zod, Server-Sent Events.
- **Agent runtime:** LangGraph, Groq LLM provider, Zod-validated tool registry.
- **Data:** PostgreSQL, Drizzle ORM, pgvector.
- **Observability:** Prometheus metrics and structured logs.

## Run locally

### Requirements

- Node.js 20.19 or later
- pnpm 10 or later
- Docker Desktop or another Docker-compatible runtime

### Setup

1. Install workspace dependencies from the repository root:

   ```bash
   pnpm install
   ```

2. Copy `.env.example` to the repository root as `.env` for database migrations. The sample database URL matches the local Docker Compose service. Add your `GROQ_API_KEY`; add `TAVILY_API_KEY` to enable web search.

3. Copy `.env.example` to `apps/api/.env` too. The API process loads its environment from the API package directory. Keep real API keys out of Git.

4. Start PostgreSQL and apply the database migrations:

   ```bash
   pnpm db:up
   pnpm db:migrate
   ```

5. Start the API and web app in separate terminals:

   ```bash
   pnpm dev:api
   ```

   ```bash
   pnpm dev:web
   ```

6. Open [http://localhost:3000](http://localhost:3000), create an account, and start a conversation.

The API defaults to `http://localhost:4000`. Set `NEXT_PUBLIC_API_URL` in `apps/web/.env.local` to override the frontend API address.

## Project structure

```text
apps/
  api/                  Fastify API, routes, services, and run manager
  web/                  Next.js application and dashboard
packages/
  agent-runtime/        LangGraph workflow and agent tools
  core/                 Shared domain types and contracts
  infrastructure/       Drizzle schema, repositories, and migrations
  integrations/         LLM, embeddings, and document processing
  memory/               Memory extraction, persistence, and retrieval
  observability/        Metrics and structured logging
docs/
  agent-diagrams.md     Detailed Mermaid diagrams
  architecture.md      Architecture notes
```

## Strengths

- **Complete vertical slice:** the project connects a user-facing chat app to a real API, agent workflow, external model provider, and persistent database.
- **Explicit agent control flow:** LangGraph makes the run lifecycle, retrieval step, conditional tool loop, completion, and tool limits visible in code.
- **Useful retrieval features:** memories and document chunks are embedded and retrieved in the context of the current user.
- **Responsive streaming:** tokens can arrive live; durable events support reconnect/replay, and active runs can be cancelled.
- **Extensible tools:** the registry validates inputs and applies an allow-list and timeout before a tool executes.
- **Portfolio-ready engineering story:** the project can demonstrate RAG, tool calling, streaming, persistence, and observability together.

## Current limitations

- **Not production-ready yet:** the code has session-based authentication, but public launch still needs account verification/recovery, distributed rate limiting, security review, and tested deployment configuration.
- **Web citations need verification:** the model is instructed to use returned URLs, but citations are not independently checked against the claims in its answer. Provider errors also need clearer diagnostics in the UI.
- **Reminders do not notify:** reminders can be stored and completed, but there is no scheduler or notification channel that fires when a due time arrives.
- **Memory quality needs evaluation:** goal and preference recall should be measured against a curated set of examples, including cases where the correct answer is “I don't know.”
- **End-to-end confidence needs work:** add PostgreSQL-backed tests for streaming, cancellation, document ingestion/search/deletion, and strict isolation between users' data.
- **Portfolio visuals are still needed:** add current screenshots of the chat, knowledge, memories, and settings pages, plus a short product demo.

## Recommended next steps

1. Add end-to-end integration tests for registration, conversation streaming, cancellation, document RAG, memory retrieval, and reminder ownership.
2. Verify user-data isolation across every API and tool using multiple test users.
3. Add safe, visible web-search errors and validate citations against the exact tool results.
4. Add a scheduler and an in-app or email notification channel for reminders.
5. Create an evaluation set for memory recall, document grounding, tool selection, and unsupported claims.
6. Add CI, deploy a staging instance, capture real UI screenshots, and document backups and recovery.

## License

This repository does not currently include a license. Add one before accepting outside contributions or granting reuse rights.
