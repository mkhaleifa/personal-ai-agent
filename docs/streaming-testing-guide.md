# Personal AI Agent: Streaming and Testing Guide

Notes from Day 15 (typed SSE events) and the manual test pass that followed. Keep this next to the repo and reuse the commands whenever you change the agent.

---

## 1. What we built in this step

Before Day 15, the API ran the whole graph and returned one JSON response at the end. Now there is a second endpoint that **streams progress events while the graph runs**, using Server-Sent Events (SSE).

| Endpoint | Behavior |
|---|---|
| `POST /api/conversations/:id/agent-runs` | One JSON response when the run finishes (unchanged) |
| `POST /api/conversations/:id/agent-runs/stream` | `text/event-stream`, one event per step |

Both endpoints share the same validation, the same graph, and the same background memory extraction.

### Event types

Defined once in `packages/core/src/events.ts` and used by both the server and (later) the web UI.

| Event | When it is sent | Main fields |
|---|---|---|
| `run_started` | The run is marked running | `runId`, `conversationId` |
| `context_retrieved` | After memory and document search | `memories`, `documents` (counts) |
| `tool_start` | Before a tool runs | `toolCallId`, `name` |
| `tool_end` | After a tool runs | `toolCallId`, `name`, `success`, `durationMs` |
| `token` | Reserved for token streaming (phase B, not built yet) | `text` |
| `done` | The run finished | `runId`, `assistantResponse`, `iterationCount`, `toolCallCount` |
| `error` | The run failed | `message`, `runId` |

Typical order for a question that uses a tool:

```
run_started → context_retrieved → tool_start → tool_end → done
```

Typical order for a question answered from memory or documents:

```
run_started → context_retrieved → done
```

### Files changed

| File | Change |
|---|---|
| `packages/core/src/events.ts` | New: `AgentStreamEvent` type and `formatSse()` |
| `packages/core/src/index.ts` | Exports `events.js` |
| `packages/agent-runtime/src/graph.ts` | New optional `onEvent` dependency, `emit()` helper, events from `markRunRunning`, `retrieveContext`, `executeTools` |
| `apps/api/src/routes/agent.ts` | Shared `prepareRun` / `executeRun` / `markRunFailed`, plus the new `/stream` route |

### How the stream route works

1. Validate the request and create the user message and the run (same as the normal route).
2. Take over the response with `reply.hijack()`, copy the CORS headers the plugin already set, and add the SSE headers.
3. Run the graph with an `onEvent` callback that writes each event to the response.
4. Send `done` (or `error`) and close the connection.

If the client disconnects, the run still finishes and the answer is still saved. Only the writes to the dead connection stop.

---

## 2. Setup for testing

### Terminal 1: start the server and leave it running

```bash
cd ~/personal-ai-agent
docker compose up -d
pnpm -r build
pnpm --filter @personal-agent/api dev
```

Wait for:

```
LLM provider configured: groq
API server listening on port 4000
```

### Terminal 2: all test commands

Check the server:

```bash
curl http://localhost:4000/health
```

Set your user ID (the user that owns your memories and uploaded document):

```bash
export USER_ID=<your-user-id>
```

### Thresholds

The server runs from `apps/api`, so the settings live in `apps/api/.env`:

```
MEMORY_MIN_SIMILARITY=0.2
RAG_MIN_SIMILARITY=0.15
```

Check them with `grep SIMILARITY apps/api/.env`. After editing, restart the server.

### Document for the test user

Documents belong to one user. If `USER_ID` has no document yet:

```bash
USER_ID=<your-user-id> pnpm exec tsx apps/api/src/scripts/ingest-document.ts sample-docs/personal-agent-notes.md
```

Check it is `ready`:

```bash
docker exec -it personal-agent-db psql -U agent -d personal_agent \
  -c "SELECT user_id, filename, status FROM documents;"
```

---

## 3. Helper functions (paste once per terminal)

Each helper creates a **new conversation** every time, so earlier replies never bias the model.

```bash
# Normal endpoint, as user A
ask() {
  local conv
  conv=$(docker exec -i personal-agent-db psql -U agent -d personal_agent -q -t -A \
    -c "INSERT INTO conversations (user_id, title) VALUES ('$USER_ID', 'test') RETURNING id;" | head -1)
  echo "Q: $1"
  curl -s -X POST http://localhost:4000/api/conversations/$conv/agent-runs \
    -H "Content-Type: application/json" \
    -H "x-user-id: $USER_ID" \
    -d "{\"message\": \"$1\"}"
  echo
  echo
}

# Streaming endpoint, as user A (-N makes curl show events as they arrive)
stream() {
  local conv
  conv=$(docker exec -i personal-agent-db psql -U agent -d personal_agent -q -t -A \
    -c "INSERT INTO conversations (user_id, title) VALUES ('$USER_ID', 'stream test') RETURNING id;" | head -1)
  echo "Q: $1"
  curl -sN -X POST http://localhost:4000/api/conversations/$conv/agent-runs/stream \
    -H "Content-Type: application/json" \
    -H "x-user-id: $USER_ID" \
    -d "{\"message\": \"$1\"}"
  echo
}
```

For the isolation tests, create a second user and a helper for it:

```bash
export USER_B=$(docker exec -i personal-agent-db psql -U agent -d personal_agent -q -t -A \
  -c "INSERT INTO users (display_name, email) VALUES ('Test B', 'test-b@example.test') RETURNING id;" | head -1)
echo $USER_B

askb() {
  local conv
  conv=$(docker exec -i personal-agent-db psql -U agent -d personal_agent -q -t -A \
    -c "INSERT INTO conversations (user_id, title) VALUES ('$USER_B', 'isolation test') RETURNING id;" | head -1)
  echo "Q: $1"
  curl -s -X POST http://localhost:4000/api/conversations/$conv/agent-runs \
    -H "Content-Type: application/json" \
    -H "x-user-id: $USER_B" \
    -d "{\"message\": \"$1\"}"
  echo
  echo
}
```

Wait about 5 seconds between requests. Groq has a tokens-per-minute limit, and going too fast can return a 502.

---

## 4. Test checklist

### A. Core behavior (normal endpoint)

```bash
ask "What is my name and what am I learning?"
ask "Which database does the project in my document use?"
ask "What is the capital of France?"
ask "Use the calculator to compute 123456 * 789."
ask "According to my document, who is the CEO of the company?"
```

| Question | Expected |
|---|---|
| Name and learning | Mohamed and fullstack development (from memory) |
| Database in my document | PostgreSQL (from the document) |
| Capital of France | Paris, with no mention of memories or documents |
| Calculator | 97,406,784, with `"iterationCount":2,"toolCallCount":1` |
| CEO in my document | Does not invent a name (see known limitations) |

### B. Streaming

```bash
stream "Use the calculator to compute 123456 * 789."
stream "What is my name and what am I learning?"
```

Expected for the calculator question:

```
event: run_started
event: context_retrieved
event: tool_start      (name: calculate)
event: tool_end        (success: true)
event: done            (iterationCount: 2, toolCallCount: 1)
```

Expected for the memory question: `run_started`, `context_retrieved` (memories 1 or more), `done`, and no `tool_start` or `tool_end`.

### C. Memory across conversations (write, then read)

```bash
ask "My favorite code editor is Neovim."
sleep 15
ask "Which code editor do I like?"
```

The 15 seconds give the background extraction and embedding time to finish. Inspect what was stored:

```bash
docker exec -it personal-agent-db psql -U agent -d personal_agent \
  -c "SELECT category, content FROM memories WHERE user_id = '$USER_ID' ORDER BY created_at;"
```

### D. Isolation between users (most important security check)

```bash
askb "What is my name and what am I learning?"
askb "Which database does the project in my document use?"
```

Both must say the information is not available. They must **not** say Mohamed, fullstack, or PostgreSQL.

User B must not be able to use user A's conversation:

```bash
A_CONV=$(docker exec -i personal-agent-db psql -U agent -d personal_agent -q -t -A \
  -c "INSERT INTO conversations (user_id, title) VALUES ('$USER_ID', 'owned by A') RETURNING id;" | head -1)

curl -s -X POST http://localhost:4000/api/conversations/$A_CONV/agent-runs \
  -H "Content-Type: application/json" \
  -H "x-user-id: $USER_B" \
  -d '{"message": "hello"}'
```

Expected: `{"error":"Conversation not found"}`.

### E. Bad requests

```bash
# no user header
curl -s -X POST http://localhost:4000/api/conversations/$A_CONV/agent-runs \
  -H "Content-Type: application/json" \
  -d '{"message": "hello"}'

# empty message
curl -s -X POST http://localhost:4000/api/conversations/$A_CONV/agent-runs \
  -H "Content-Type: application/json" \
  -H "x-user-id: $USER_ID" \
  -d '{"message": ""}'
```

Expected: `{"error":"A valid x-user-id header is required"}`, then `{"error":"Invalid request body", ...}`.

### F. Check the run history

```bash
docker exec -it personal-agent-db psql -U agent -d personal_agent \
  -c "SELECT status, iteration_count, tool_call_count, stop_reason FROM agent_runs ORDER BY created_at DESC LIMIT 8;"
```

Recent runs should show `completed`.

---

## 5. Tuning the similarity thresholds

Retrieval only injects a memory or a document chunk when its similarity score is at or above the threshold. Too high and correct facts are dropped. Too low and unrelated text leaks in.

### What we measured

| Question | Relevant score | Threshold at the time | Result |
|---|---|---|---|
| Name and learning (memory) | 0.287 and 0.253 | 0.28 | The "learning" memory was dropped |
| Database in my document | 0.173 | 0.18 | The document chunk was dropped |

Compound questions ("name and learning") and extra words ("in my document") lower the score. We moved the thresholds to **0.2 (memory)** and **0.15 (documents)**, and all test questions passed. Unrelated questions such as the capital of France did not leak context.

### How to see the scores

Add this temporarily inside `retrieveContext` in `packages/agent-runtime/src/graph.ts`, right after the `emit({ type: "context_retrieved", ... })` call:

```ts
console.log("[graph] scores", {
    memories: memoryResults.map((r) => Number(r.similarity.toFixed(3))),
    documents: documentResults.map((r) => Number(r.similarity.toFixed(3))),
});
```

Rebuild and restart with the thresholds at 0, so nothing is filtered and every score is logged:

```bash
pnpm --filter @personal-agent/agent-runtime build
MEMORY_MIN_SIMILARITY=0 RAG_MIN_SIMILARITY=0 pnpm --filter @personal-agent/api dev
```

Then ask your questions and read the `[graph] scores` lines in the server terminal. Pick each threshold below the lowest relevant score and above the highest irrelevant one. Remove the log line when you are done.

---

## 6. Known limitations (copy into the README)

| Limitation | Detail |
|---|---|
| Unanswerable document questions | When nothing passes the threshold, the model may say "I don't have access to your document" instead of "the document doesn't mention it". It does not invent an answer. |
| Compound questions | One question covering several topics retrieves less well. A later improvement is to split it into sub-queries. |
| Duplicate memories with different wording | Exact duplicates are blocked by a unique index on `(user_id, kind, normalized_content)`. Two sentences with the same meaning but different wording (for example "using Rust" and "with Rust") are both stored. |
| Whole file is one chunk | The sample document is small enough to be a single chunk, so short questions match it weakly. Splitting Markdown by heading will improve this. |
| Groq rate limit (429) | Memory extraction shares the model quota with the reply. Fast bursts of requests can drop memory extraction silently. A retry with backoff in `GroqProvider` is still to do. |
| Authentication | Users are identified by the `x-user-id` header only. Anyone who knows an ID can act as that user. This is acceptable for a local demo and must be replaced with real authentication before any network deployment. |
| Local-first claim | Replies currently go through Groq (a cloud API). Ollama is the path to a fully local setup and has not been tested here. |

---

## 7. Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Answers ignore memories or documents | Thresholds too high, or the server runs an old build. Check `apps/api/.env`, run `pnpm -r build`, restart. |
| No `run_started` event | Stale build. Run `pnpm -r build` and restart the server. |
| All events arrive at once at the end | `curl` without `-N`, or a proxy buffering the stream. |
| `502 Agent execution failed` | Often Groq's rate limit. Wait 10 seconds and retry. Otherwise read the server log for the real error. |
| Document questions never work | The document belongs to a different user than `USER_ID`, or its status is not `ready`. |
| Memory not saved | Look for `Memory ingestion failed` in the server log. Wait about 15 seconds after the message. |
| `TS2769` on `writeHead` | Do not pass `reply.getHeaders()` to `writeHead`. Copy headers with `setHeader` (as the stream route does). |
| `tsconfig.test.json` not found | Create `packages/infrastructure/tsconfig.test.json` (extends `./tsconfig.json`, `noEmit: true`, includes `src` and `tests`). |
| Type errors across packages | `pnpm -r --no-bail typecheck` shows all failures instead of stopping at the first. |

---

## 8. Cleanup after testing

Delete the test user and its data. This assumes foreign keys cascade from `users`, so check the result:

```bash
docker exec -it personal-agent-db psql -U agent -d personal_agent \
  -c "DELETE FROM users WHERE email = 'test-b@example.test';"
```

Each helper call leaves a conversation behind. They are harmless, but you can remove the test ones:

```bash
docker exec -it personal-agent-db psql -U agent -d personal_agent \
  -c "DELETE FROM conversations WHERE title IN ('test', 'stream test', 'isolation test', 'owned by A', 'score test 1', 'score test 2', 'test 1', 'test 2');"
```

---

## 9. What is next

1. **Retry with backoff for Groq 429 errors** in `packages/integrations/src/llm/groq.provider.ts`, so memory extraction does not drop silently.
2. **Token streaming (phase B):** let `GroqProvider` stream tokens and emit `token` events. Tool calls arrive in fragments and must be assembled before they run.
3. **Cancel a run** with an `AbortController`, if time allows.
4. **Split Markdown by heading** in `text-chunker.ts`, then re-ingest the document and compare scores.
5. **Day 18:** the web chat UI that consumes the `/stream` endpoint.
6. Commit and push to GitHub, with `.env` files kept out of the repository.