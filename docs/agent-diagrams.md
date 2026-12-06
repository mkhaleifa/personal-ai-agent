# Personal AI Agent — Mermaid Diagrams

This page is the visual map of the project. GitHub renders the Mermaid blocks directly in Markdown.

## 1. System architecture

The frontend talks to the Fastify API. The API owns authentication, validation, storage access, document upload, and run lifecycle. `RunManager` invokes LangGraph and relays events to the browser. PostgreSQL stores durable state; pgvector supports semantic retrieval.

```mermaid
flowchart LR
    User([User]) --> Browser
    subgraph Frontend[Next.js frontend]
        Browser[Chat and dashboards]
        Client[API client and React Query]
        SSE[SSE parser and streaming UI]
        Browser --> Client --> SSE
    end
    subgraph API[Fastify API]
        Routes[Auth, conversation, memory, document, run routes]
        Session[Session and ownership validation]
        Manager[RunManager]
        Ingestion[Document ingestion service]
        Routes --> Session
        Routes --> Manager
        Routes --> Ingestion
    end
    subgraph Runtime[Agent runtime]
        Graph[LangGraph]
        Retrieval[Memory and document retrieval]
        Prompt[Conversation plus retrieved context]
        Provider[Groq LLM provider]
        Registry[Tool registry and execution policy]
        Graph --> Retrieval --> Prompt --> Provider
        Provider -->|Tool call| Registry
        Registry -->|Tool result| Provider
    end
    subgraph Tools[Tools]
        Calculator[Calculator]
        CurrentTime[Current time]
        WebSearch[Read-only web search]
        DocumentSearch[Search user's documents]
        Reminders[Reminder operations]
    end
    subgraph Database[PostgreSQL and pgvector]
        Identity[(Users and sessions)]
        ChatData[(Conversations and messages)]
        RunData[(Runs and sequenced events)]
        Memories[(Memories and vectors)]
        Knowledge[(Documents, chunks, vectors)]
        ReminderData[(Reminders)]
    end
    Client <-->|JSON over HTTP| Routes
    SSE <-->|Server-Sent Events| Routes
    Session --> Identity
    Manager --> Graph
    Manager --> ChatData
    Manager --> RunData
    Retrieval --> Memories
    Retrieval --> Knowledge
    Ingestion --> Knowledge
    Registry --> Calculator
    Registry --> CurrentTime
    Registry --> WebSearch
    Registry --> DocumentSearch
    Registry --> Reminders
    DocumentSearch --> Knowledge
    Reminders --> ReminderData
    Provider <-->|Inference| Groq[Groq API]
    WebSearch <-->|Search request| Tavily[Tavily API]
    Manager --> Telemetry[Metrics and structured logs]
```

## 2. LangGraph state machine

This is the workflow implemented in `packages/agent-runtime/src/graph.ts`. Every node is wrapped in a `guard(...)` that checks cancellation before work begins.

```mermaid
flowchart TD
    Start([START]) --> MarkRunning[mark_running]
    MarkRunning --> LoadHistory[load_history]
    LoadHistory --> RetrieveContext[retrieve_context]
    RetrieveContext --> Generate[generate_response]
    Generate --> Route{Model output}
    Route -->|Final text| Persist[persist_response]
    Route -->|Tool calls| CheckLimit{Iteration or tool-call limit reached?}
    CheckLimit -->|No| Execute[execute_tools]
    Execute --> Generate
    CheckLimit -->|Yes| HandleLimit[tool_limit]
    HandleLimit --> Persist
    Persist --> Complete[complete_run]
    Complete --> End([END])
```

| Node | Responsibility |
| --- | --- |
| `mark_running` | Marks the run running and emits `run_started`. |
| `load_history` | Loads up to 20 conversation messages and builds the initial system prompt. |
| `retrieve_context` | Retrieves user memories and document chunks in parallel, then adds relevant context to the prompt. |
| `generate_response` | Calls the model with conversation, context, and allowed tools; emits streaming tokens. |
| `execute_tools` | Validates tool arguments and policy, executes calls, emits lifecycle events, and returns results to the model. |
| `tool_limit` | Stops further tool loops when run limits are reached. |
| `persist_response` | Saves the assistant's final response. |
| `complete_run` | Marks the run complete and records counters/status. |

Current settings allow up to 6 model iterations and 8 tool calls per run. The tool policy applies a 5-second execution timeout.

## 3. Chat request and live streaming

```mermaid
sequenceDiagram
    actor User
    participant UI as Next.js chat
    participant API as Fastify agent route
    participant RM as RunManager
    participant Graph as LangGraph
    participant Model as Groq
    participant DB as PostgreSQL
    User->>UI: Submit message
    UI->>API: POST /api/conversations/:id/agent-runs/stream
    API->>DB: Check session and conversation ownership
    API->>DB: Save user message and create run
    API->>RM: Start run and open SSE stream
    RM->>Graph: Invoke with userId, conversationId, runId
    Graph->>DB: Load history and retrieval context
    Graph->>Model: Generate with prompt and tool definitions
    loop Until final answer
        Model-->>Graph: Token or tool-call request
        Graph-->>RM: Token/tool/context/run event
        RM->>DB: Persist ordered non-token event
        RM-->>API: Publish event
        API-->>UI: SSE event
        opt Model requested a tool
            Graph->>Graph: Validate and execute tool
            Graph->>Model: Continue with tool result
        end
    end
    Graph->>DB: Save assistant response and complete run
    RM-->>UI: done event with final answer
```

Tokens are transient for low latency; lifecycle and context events are sequenced and persisted so clients can reconnect and replay. The user can cancel an active run; the abort signal is checked between graph nodes and passed to tools.

## 4. Personal memory lifecycle

Memory ingestion runs asynchronously after a successful agent run. Only the user's message is used as evidence. Extracted memories are stored for that user and embedded for later similarity search.

```mermaid
flowchart LR
    UserMessage[User message] --> Extract[MemoryExtractor]
    Extract --> Candidate{Durable personal fact, goal, preference, or project?}
    Candidate -->|No| Skip[Do not store]
    Candidate -->|Yes| Validate[Validate confidence and filter sensitive data]
    Validate --> Save[Save memory under userId]
    Save --> Embed[Create vector embedding]
    Embed --> MemoryDB[(Memories and memory embeddings)]
    Question[Next user question] --> Query[Build retrieval query]
    Query --> Similarity[Find similar memories for same user]
    MemoryDB --> Similarity
    Similarity --> Prompt[Add matching memories to system context]
    Prompt --> LLM[Generate grounded answer]
```

For personal questions about goals, projects, preferences, or identity, the runtime uses a broader memory query and disables `search_web`. If retrieved history/memory contains no evidence, the agent should say it does not know rather than guess. Ingestion and embedding happen asynchronously, so a newly stated fact may not be searchable immediately.

## 5. Document upload and RAG

PDF, TXT, and Markdown uploads are scoped to the current user. Duplicate content for the same user is detected by content hash.

```mermaid
flowchart TD
    Upload[Upload PDF, TXT, or Markdown] --> Check[Validate owner, type, size, and non-empty file]
    Check --> Parse[Extract text and calculate content hash]
    Parse --> Duplicate{Same hash already exists for this user?}
    Duplicate -->|Yes| ReturnExisting[Return existing document]
    Duplicate -->|No| Split[Split into overlapping chunks]
    Split --> SaveChunks[Save chunks with userId and documentId]
    SaveChunks --> Embed[Embed each chunk]
    Embed --> SaveVectors[(Persist vectors in pgvector)]
    SaveVectors --> Ready[Mark document ready]
    SaveChunks -->|Failure| Failed[Mark document failed]
    Question[Question about uploaded knowledge] --> QEmbed[Embed the query]
    QEmbed --> Search[Similarity search scoped to userId]
    SaveVectors --> Search
    Search --> Context[Add filename and relevant excerpt to context]
    Context --> Model[Answer and identify document source]
```

Current chunking uses 1,200 characters with 200 characters of overlap, with a maximum of 1,000 chunks per document. Retrieval uses a configurable similarity threshold.

## 6. Tool execution

The model requests a tool by name and arguments; the runtime performs the actual execution. It parses the JSON, checks the allow-list, validates the Zod schema, applies a timeout, and returns success or failure to the model.

```mermaid
sequenceDiagram
    participant Model as LLM
    participant Graph as Agent graph
    participant Registry as ToolRegistry
    participant Tool as Selected tool
    participant Repo as User-scoped repository
    Model-->>Graph: Tool name and JSON arguments
    Graph->>Registry: Execute with userId and abort signal
    Registry->>Registry: Check policy, parse JSON, validate schema
    Registry->>Tool: Run validated call with timeout
    opt Tool reads or updates user records
        Tool->>Repo: Query scoped to current userId
        Repo-->>Tool: User-owned records only
    end
    Tool-->>Registry: Result or controlled error
    Registry-->>Graph: Structured result and duration
    Graph-->>Model: Tool result message
    Model-->>Graph: Final answer or another tool call
```

The available tools are `calculate`, `get_current_time`, `search_web`, `search_user_documents`, `create_reminder`, `list_reminders`, and `complete_reminder`. Web search is read-only and needs `TAVILY_API_KEY`. Reminder CRUD is persistent, but no scheduler sends an alert when a due time arrives.

## 7. Data relationships

```mermaid
erDiagram
    USERS ||--o{ AUTH_SESSIONS : has
    USERS ||--o{ CONVERSATIONS : owns
    CONVERSATIONS ||--o{ MESSAGES : contains
    CONVERSATIONS ||--o{ AGENT_RUNS : starts
    AGENT_RUNS ||--o{ AGENT_RUN_EVENTS : emits
    USERS ||--o{ MEMORIES : owns
    MESSAGES o|--o{ MEMORIES : supports
    MEMORIES ||--o{ MEMORY_EMBEDDINGS : indexed_as
    USERS ||--o{ DOCUMENTS : owns
    DOCUMENTS ||--o{ DOCUMENT_CHUNKS : split_into
    DOCUMENT_CHUNKS ||--o{ DOCUMENT_CHUNK_EMBEDDINGS : indexed_as
    USERS ||--o{ REMINDERS : owns

    USERS {
        uuid id PK
        text display_name
        text email
    }
    CONVERSATIONS {
        uuid id PK
        uuid user_id FK
        text title
    }
    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        text role
        text content
    }
    AGENT_RUNS {
        uuid id PK
        uuid conversation_id FK
        text status
    }
    DOCUMENTS {
        uuid id PK
        uuid user_id FK
        text filename
        text status
    }
    REMINDERS {
        uuid id PK
        uuid user_id FK
        text title
        timestamp due_at
        timestamp completed_at
    }
```

## 8. Next engineering steps

```mermaid
flowchart TD
    Foundation[Working agent foundation] --> Hardening[Production security and operations]
    Foundation --> Evaluation[Agent quality evaluations]
    Foundation --> Notifications[Reminder delivery]
    Foundation --> Demo[Portfolio demo and screenshots]
    Hardening --> Accounts[Email verification and account recovery]
    Hardening --> Abuse[Distributed limits and abuse controls]
    Hardening --> Privacy[Retention, backups, and privacy controls]
    Evaluation --> MemoryEval[Goal and preference recall]
    Evaluation --> RAGEval[Document answer quality and attribution]
    Evaluation --> WebEval[Search grounding and citation checks]
    Evaluation --> ToolEval[Tool selection and failure behavior]
    Notifications --> Scheduler[Due-time scheduler]
    Notifications --> Channel[In-app or email notification]
    Demo --> CI[CI build, lint, typecheck, and tests]
    Demo --> Deploy[Staging deployment and monitoring]
```

The current account/session implementation is a foundation, not a complete production account system. A good next milestone is PostgreSQL-backed integration testing for user isolation, chat streaming/cancellation, document search, memory recall, and reminder ownership; then add a staging deployment and screenshots of the actual UI.
