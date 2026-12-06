# Personal AI Agent

An AI assistant project built with **Next.js, Fastify, LangGraph, PostgreSQL, and pgvector**. It combines streamed conversations with user-scoped memory, document retrieval, and a small set of tools.

> This repository is an actively developed portfolio project. It demonstrates an end-to-end agent architecture; production deployment still needs operational hardening and broader end-to-end evaluation.

See [the detailed Mermaid diagrams](docs/agent-diagrams.md) for the full agent workflow, memory and document retrieval, streaming, tool execution, and data relationships. The shorter [architecture overview](docs/architecture.md) is also available.

## What it does

- Stream assistant responses to the chat UI with Server-Sent Events (SSE).
- Store conversations and messages in PostgreSQL.
- Extract durable user memories from user messages and retrieve them for later questions.
- Upload PDF, text, and Markdown knowledge documents, split them into chunks, embed them, and retrieve relevant passages.
- Run tools through a validated registry and policy: calculator, current time, read-only Tavily web search, user-scoped document search, and persistent reminders.
- Track runs and events, support cancellation and replay, and expose metrics.

## Architecture

### System overview

```mermaid
flowchart LR
    User([User]) --> Web

    subgraph Frontend[Next.js frontend]
        Web[Chat, conversations, memories, knowledge, settings]
        Client[API client and React Query]
        Stream[SSE parser and live chat updates]
        Web --> Client
        Client --> Stream
    end

    subgraph Backend[Fastify API]
        Routes[Auth and REST routes]
        Ownership[Session and user ownership checks]
        Runs[RunManager]
        Upload[Document upload and ingestion]
        Routes --> Ownership
        Routes --> Runs
        Routes --> Upload
    end

    subgraph Agent[LangGraph agent runtime]
        Graph[Agent workflow]
        History[Load conversation history]
        Context[Retrieve user memories and document passages]
        Model[Groq chat model]
        Policy[Tool registry and execution policy]
        Graph --> History --> Context --> Model
        Model -->|tool call| Policy
        Policy -->|tool result| Model
    end

    subgraph ToolSet[Agent tools]
        Calc[Calculator]
        Time[Current time]
        Search[Read-only web search]
        Docs[Search uploaded documents]
        Reminder[Create, list, complete reminders]
    end

    subgraph Storage[PostgreSQL and pgvector]
        ConversationDB[(Conversations and messages)]
        RunDB[(Runs and run events)]
        MemoryDB[(Memories and embeddings)]
        DocumentDB[(Documents, chunks, embeddings)]
        ReminderDB[(Reminders)]
        UserDB[(Users and sessions)]
    end

    Client <-->|HTTP API| Routes
    Stream <-->|SSE| Routes
    Runs --> Graph
    Ownership --> UserDB
    Runs --> ConversationDB
    Runs --> RunDB
    Context --> MemoryDB
    Context --> DocumentDB
    Upload --> DocumentDB
    Policy --> Calc
    Policy --> Time
    Policy --> Search
    Policy --> Docs
    Policy --> Reminder
    Docs --> DocumentDB
    Reminder --> ReminderDB
    Model <-->|Inference| Groq[Groq API]
    Search <-->|Search request| Tavily[Tavily API]
    Runs --> Metrics[Metrics and structured logs]
```

### LangGraph workflow

```mermaid
flowchart TD
    Start([START]) --> Mark[mark_running]
    Mark --> History[load_history]
    History --> Context[retrieve_context]
    Context --> Generate[generate_response]
    Generate --> Route{Model returned?}
    Route -->|Final answer| Persist[persist_response]
    Route -->|Tool calls| Limit{Tool or iteration limit reached?}
    Limit -->|No| Execute[execute_tools]
    Execute --> Generate
    Limit -->|Yes| Handle[tool_limit]
    Handle --> Persist
    Persist --> Complete[complete_run]
    Complete --> End([END])
```

Every node is wrapped in a cancellation guard. The graph loads up to 20 conversation messages, retrieves relevant memories and document chunks, then asks the model to either answer or request a tool. Tool calls are validated and limited; their results go back to the model. The run manager persists ordered events and streams tokens and status events to the browser.

### Message and streaming lifecycle

```mermaid
sequenceDiagram
    actor User
    participant UI as Next.js chat
    participant API as Fastify API
    participant RM as RunManager
    participant Graph as LangGraph
    participant LLM as Groq
    participant DB as PostgreSQL

    User->>UI: Send a message
    UI->>API: Start agent run
    API->>DB: Validate ownership; save message and run
    API->>RM: Start background run
    UI->>API: Connect to SSE stream
    RM->>Graph: Invoke with user and conversation IDs
    Graph->>DB: Load history, memories, and document context
    Graph->>LLM: Generate response with available tools
    loop Until the final answer
        LLM-->>Graph: Token or tool request
        Graph-->>RM: Token and lifecycle event
        RM->>DB: Persist sequenced events
        RM-->>UI: Stream events over SSE
        opt Model requested a tool
            Graph->>Graph: Validate and execute tool
            Graph->>LLM: Continue with tool result
        end
    end
    Graph->>DB: Save assistant response and complete run
```

## Tools

| Tool | Purpose | Needs configuration |
| --- | --- | --- |
| `calculate` | Arithmetic, powers, modulo, percentages | No |
| `get_current_time` | Current time in an IANA time zone; defaults to `Africa/Cairo` | No |
| `search_web` | Read-only web results with source URLs | `TAVILY_API_KEY` |
| `search_user_documents` | Retrieve relevant excerpts from the current user's files | Uploaded and indexed documents |
| `create_reminder` | Save a reminder for the current user | PostgreSQL migration |
| `list_reminders` | List the current user's reminders | PostgreSQL migration |
| `complete_reminder` | Complete one of the current user's reminders | PostgreSQL migration |

Web search can fail when its key is missing or invalid, the provider rejects a request, or the tool times out. The current UI reports tool status; provider-specific error details and citation verification are improvement areas.

## Tech stack

- **Frontend:** Next.js App Router, React 19, TypeScript, Tailwind CSS, TanStack Query.
- **API:** Fastify, TypeScript, Zod validation, SSE.
- **Agent:** LangGraph workflow, Groq LLM provider, tool registry and policy.
- **Persistence:** PostgreSQL, Drizzle ORM, pgvector for memory and document embeddings.
- **Monitoring:** Prometheus metrics and structured logs.

## Local development

### Requirements

- Node.js **20.19+**
- pnpm **10+**
- Docker Desktop (or a compatible Docker runtime)

### Setup

1. Install dependencies from the repository root:

   ```bash
   pnpm install
   ```

2. Copy `.env.example` to the root `.env` for Drizzle commands. The sample uses the local Docker Compose credentials and port. Set `GROQ_API_KEY`; set `TAVILY_API_KEY` to enable web search.

3. Copy `.env.example` to `apps/api/.env` as well. The API is launched from the `apps/api` package directory, so this is where `dotenv/config` loads the API's environment. Keep real secrets out of Git.

4. Start PostgreSQL and apply migrations:

   ```bash
   pnpm db:up
   pnpm db:migrate
   ```

5. Start the API and frontend in separate terminals:

   ```bash
   pnpm dev:api
   ```

   ```bash
   pnpm dev:web
   ```

6. Open [http://localhost:3000](http://localhost:3000). Create an account at `/register`, then start a conversation.

The API defaults to `http://localhost:4000`. The frontend can override this with `NEXT_PUBLIC_API_URL` in `apps/web/.env.local`.

## Repository layout

```text
apps/
  api/                  Fastify routes, services, run manager
  web/                  Next.js dashboard and chat UI
packages/
  agent-runtime/        LangGraph workflow and tools
  core/                 Shared domain types and contracts
  infrastructure/       Drizzle schema, repositories, migrations
  integrations/         LLM and embedding provider integrations
  memory/               Memory extraction, persistence, retrieval
  observability/        Metrics and structured logging
docs/
  architecture.md       Expanded system and request-flow diagrams
  agent-diagrams.md     Detailed Mermaid diagrams for the agent and project
```

## Project status and known limitations

This is a **strong portfolio prototype**, not yet a production-ready service. The core architecture is in place: a real graph with conditional tool routing, persistent conversations, streamed events with cancellation/replay, RAG, memory, and observability. The work still needed is mostly reliability, security, and proof that the features behave correctly under real use.

- **Identity and deployment security:** session-based login exists in the current API. Before a public launch, add email verification and account recovery, move rate limits to a shared store, validate production cookie/CORS/CSRF behavior, and review secrets, backups, and data retention.
- **Personal-memory quality:** test goal and preference extraction/retrieval against a curated dataset. Add memory provenance and a clear “I don't have that saved” response when retrieval returns no evidence.
- **Web-search grounding:** expose provider error details safely, tune timeout/retry behavior, and validate that cited URLs came from tool results and support the statements.
- **Reminders:** records can be created and completed, but there is no background scheduler or delivery channel yet. Add due-time processing and notifications before describing reminders as alerts.
- **End-to-end coverage:** run tests against PostgreSQL and the actual SSE/API stack for auth, user-data isolation, streaming, cancellation, document ingestion/search/deletion, memory edits, and reminder ownership.
- **Operations:** add CI checks, deploy a staging environment, document migrations and recovery, and collect latency/error/cost measurements.

## Suggested next steps

1. Add a tested end-to-end path for creating an account, starting a chat, and receiving streamed tokens.
2. Add integration tests proving one user's conversations, memories, documents, and reminders cannot be accessed by another user.
3. Improve web-search observability and citation validation; include a clear UI explanation when the provider is unavailable.
4. Add a scheduler and notification delivery for reminders, or keep presenting them as saved tasks until delivery exists.
5. Build a small evaluation set for memory recall, document answers, tool selection, and refusal to invent personal facts.
6. Deploy a staging version and add screenshots of the chat, knowledge, memories, and settings pages here.

## License

No license file is currently included. Add a `LICENSE` before inviting external contributions or allowing reuse.
