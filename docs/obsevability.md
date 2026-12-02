# Day 17 --- Observability

## Goal

Day 17 adds observability to the Personal AI Agent so we can inspect
agent execution, measure performance, and expose metrics in Prometheus
format.

The implementation covers:

-   Structured logging.
-   Agent run counters and duration histograms.
-   LLM request counters, duration histograms, and token counters.
-   Tool call counters and execution-duration histograms.
-   Execution-span duration histograms.
-   An HTTP `/metrics` endpoint.

> **Testing status:** The successful-run metrics, LLM metrics, execution
> spans, tool metrics, and `/metrics` endpoint were tested successfully
> using the running application. Structured logging was added to the
> implementation, but a specific structured-log output was not included
> in the terminal evidence recorded here.

------------------------------------------------------------------------

## 1. Implementation overview

### Core observability contract

File:

``` text
packages/core/src/observability.ts
```

The core package defines the shared observability contract used by the
agent runtime and observability implementation.

The contract includes:

-   `ObservationStatus`: `success`, `error`, or `cancelled`.
-   `SpanAttributes`: key/value attributes attached to an operation.
-   `StartSpanInput`: identifies a run, span name, and optional attributes.
-   `SpanHandle`: ends a span and records its status and optional attributes.
-   `RecordRunInput`: records a run's status, duration, iteration count, and tool-call count.
-   `RecordLLMCallInput`: records provider, model, duration, token counts, and finish reason.
-   `RecordToolCallInput`: records tool name, success, and duration.
-   `Observability`: exposes `startSpan`, `recordRun`, `recordLLMCall`,
    and `recordToolCall`.


The metrics factory is `createMetrics()`. It returns the registry and
the metric instruments used by the application:

-   `agentRunsTotal`
-   `agentRunDuration`
-   `llmRequestsTotal`
-   `llmRequestDuration`
-   `llmTokensTotal`
-   `toolCallsTotal`
-   `toolDuration`
-   `spanDuration`

`createObservability({ metrics, logger })` connects the metrics
instruments with the structured logger and implements the core
observability interface.

### Agent graph instrumentation

File:

``` text
packages/agent-runtime/src/graph.ts
```

The graph receives an optional `observability` dependency.

The graph records spans around important operations, including:

-   `run.mark_running`
-   `conversation.load_history`
-   `memory.retrieve`
-   `document.retrieve`
-   `context.retrieve`
-   `llm.generate`
-   `message.persist`
-   `run.complete`

It also records LLM request information and tool execution results when
those operations occur.

### API metrics endpoint

File:

``` text
apps/api/src/routes/observability.ts
```

The API exposes:

``` text
GET /metrics
```

The route reads the Prometheus registry and returns metrics in
Prometheus text exposition format.

The route is registered in:

``` text
apps/api/src/app.ts
```

The application composition in:

``` text
apps/api/src/composition.ts
```

creates the shared metrics registry, structured logger, and
observability implementation, then wires observability into the run
manager and API application.

------------------------------------------------------------------------

## 2. Build the project

Run these commands from the repository root:

``` bash
pnpm install
pnpm build
```

Purpose:

-   `pnpm install` installs workspace dependencies.
-   `pnpm build` builds the workspace packages and checks TypeScript
    compilation.

The successful runtime tests below demonstrate that the API and
observability implementation were running. Keep the actual build output
from your terminal with your project notes if you want a separate record
of the build step.

------------------------------------------------------------------------

## 3. Test a normal agent run

The first test asks the agent what it knows about the current project.

### Command

``` bash
curl -X POST \
http://localhost:4000/api/conversations/30cab23b-6339-4c28-8027-c4c9f55f63ae/agent-runs \
-H "Content-Type: application/json" \
-H "x-user-id: 6afa7792-f6a6-410c-9c4b-4972638559b5" \
-d '{
  "message": "What do you know about my current project?"
}'
```

### Actual output

``` json
{
  "data": {
    "runId": "b85fa949-1312-4dd1-9ef4-7aa131c64f9e",
    "conversationId": "30cab23b-6339-4c28-8027-c4c9f55f63ae",
    "userMessageId": "48827af8-14fd-487a-901c-291ddb61e016",
    "assistantResponse": "You’re working on a project named Orion, which you’re developing in Rust, and you’re also learning full‑stack development.",
    "status": "completed",
    "iterationCount": 1,
    "toolCallCount": 0
  }
}
```

This confirms that the normal agent-run endpoint returned a completed
run. The response also shows that this run did not call a tool.

------------------------------------------------------------------------

## 4. Test the Prometheus metrics endpoint

### Command

``` bash
curl -i http://localhost:4000/metrics
```

### Actual HTTP response headers

``` text
HTTP/1.1 200 OK
vary: Origin
content-type: text/plain; version=0.0.4; charset=utf-8
content-length: 20490
Date: Wed, 02 Dec 2026 13:37:56 GMT
Connection: keep-alive
Keep-Alive: timeout=72
```

The important result is:

``` text
HTTP/1.1 200 OK
content-type: text/plain; version=0.0.4; charset=utf-8
```

This confirms that `/metrics` is reachable and returns Prometheus text
format.

### Relevant metrics from the first run

The endpoint returned process and Node.js runtime metrics as well as
application-specific metrics.

The application metrics included:

``` text
# HELP agent_runs_total Total number of completed agent runs
# TYPE agent_runs_total counter
agent_runs_total{status="success"} 1

# HELP agent_run_duration_seconds Duration of completed agent runs in seconds
# TYPE agent_run_duration_seconds histogram
agent_run_duration_seconds_sum{status="success"} 1.098
agent_run_duration_seconds_count{status="success"} 1

# HELP agent_llm_requests_total Total number of LLM requests
# TYPE agent_llm_requests_total counter
agent_llm_requests_total{provider="groq",model="openai/gpt-oss-20b"} 1

# HELP agent_llm_request_duration_seconds LLM request duration in seconds
# TYPE agent_llm_request_duration_seconds histogram
agent_llm_request_duration_seconds_sum{provider="groq",model="openai/gpt-oss-20b"} 0.845
agent_llm_request_duration_seconds_count{provider="groq",model="openai/gpt-oss-20b"} 1

# HELP agent_llm_tokens_total Total number of LLM tokens
# TYPE agent_llm_tokens_total counter
agent_llm_tokens_total{provider="groq",model="openai/gpt-oss-20b",direction="input"} 534
agent_llm_tokens_total{provider="groq",model="openai/gpt-oss-20b",direction="output"} 73
```

### Filter the application metrics

Command used:

``` bash
curl -s http://localhost:4000/metrics | grep -E 'agent_runs|agent_run_duration|llm_requests|llm_tokens|tool_calls|span_duration'
```

The output confirmed:

``` text
agent_runs_total{status="success"} 1
agent_run_duration_seconds_sum{status="success"} 1.098
agent_run_duration_seconds_count{status="success"} 1

agent_llm_requests_total{provider="groq",model="openai/gpt-oss-20b"} 1

agent_llm_tokens_total{provider="groq",model="openai/gpt-oss-20b",direction="input"} 534
agent_llm_tokens_total{provider="groq",model="openai/gpt-oss-20b",direction="output"} 73
```

The span histogram also recorded these operations:

``` text
run.mark_running
conversation.load_history
memory.retrieve
document.retrieve
context.retrieve
llm.generate
message.persist
run.complete
```

Their measured duration sums included:

Span                                 Duration
  ----------------------------- ---------------
`run.mark_running`              0.002 seconds
`conversation.load_history`     0.009 seconds
`memory.retrieve`               0.192 seconds
`document.retrieve`             0.193 seconds
`context.retrieve`              0.194 seconds
`llm.generate`                  0.846 seconds
`message.persist`               0.006 seconds
`run.complete`                  0.002 seconds

These are recorded span durations. Some spans may overlap or wrap other
operations, so do not add them together to calculate total run duration.

------------------------------------------------------------------------

## 5. Test tool execution metrics

The next test explicitly asks the agent to use the `calculate` tool.

### Command

``` bash
curl -X POST \
http://localhost:4000/api/conversations/30cab23b-6339-4c28-8027-c4c9f55f63ae/agent-runs \
-H "Content-Type: application/json" \
-H "x-user-id: 6afa7792-f6a6-410c-9c4b-4972638559b5" \
-d '{
  "message": "Use the calculate tool to calculate 125 * 48. Return the result."
}'
```

### Actual output

``` json
{
  "data": {
    "runId": "a108fdb1-0857-4516-93c7-a2a09077dc17",
    "conversationId": "30cab23b-6339-4c28-8027-c4c9f55f63ae",
    "userMessageId": "1f850228-4787-4c26-bc7a-129d91850eec",
    "assistantResponse": "6000",
    "status": "completed",
    "iterationCount": 2,
    "toolCallCount": 1
  }
}
```

This confirms that the agent completed the request, called one tool, and
returned the correct result: `6000`.

### Inspect tool metrics

Command:

``` bash
curl -s http://localhost:4000/metrics | grep -A 15 'agent_tool_calls_total'
```

### Actual output

``` text
# HELP agent_tool_calls_total Total number of tool calls
# TYPE agent_tool_calls_total counter
agent_tool_calls_total{tool="calculate",success="true"} 1

# HELP agent_tool_duration_seconds Tool execution duration in seconds
# TYPE agent_tool_duration_seconds histogram
agent_tool_duration_seconds_bucket{le="0.01",tool="calculate"} 1
agent_tool_duration_seconds_bucket{le="0.05",tool="calculate"} 1
agent_tool_duration_seconds_bucket{le="0.1",tool="calculate"} 1
agent_tool_duration_seconds_bucket{le="0.25",tool="calculate"} 1
agent_tool_duration_seconds_bucket{le="0.5",tool="calculate"} 1
agent_tool_duration_seconds_bucket{le="1",tool="calculate"} 1
agent_tool_duration_seconds_bucket{le="2",tool="calculate"} 1
agent_tool_duration_seconds_bucket{le="5",tool="calculate"} 1
agent_tool_duration_seconds_bucket{le="+Inf",tool="calculate"} 1
agent_tool_duration_seconds_sum{tool="calculate"} 0.003
agent_tool_duration_seconds_count{tool="calculate"} 1
```

Interpretation:

-   `tool="calculate"` identifies the tool.
-   `success="true"` means the recorded tool execution succeeded.
-   The counter value `1` means one successful calculate-tool call has
    been recorded.
-   The histogram sum `0.003` means the recorded execution duration was
    0.003 seconds (3 milliseconds).
-   The histogram count `1` means one tool execution was observed.

------------------------------------------------------------------------

## 6. Day 17 test summary

  ----------------------------------------------------------------------------------------
Feature                 Evidence                                 Result
  ----------------------- ---------------------------------------- -----------------------
Metrics HTTP endpoint   `HTTP/1.1 200 OK`                        Passed

Prometheus output       `text/plain; version=0.0.4`              Passed
format

Agent run counter       `agent_runs_total{status="success"} 1`   Passed

Agent run duration      `1.098` seconds                          Passed

LLM request counter     One Groq request                         Passed

LLM duration            `0.845` seconds                          Passed

LLM token tracking      534 input, 73 output                     Passed

Execution spans         Eight named spans                        Passed

Tool call counter       One successful `calculate` call          Passed

Tool duration           `0.003` seconds                          Passed

Structured logger       Implementation added; output not         Not yet independently
captured in these tests                  verified

Error/cancellation      Not exercised in these tests             Not yet verified
metrics
  ----------------------------------------------------------------------------------------

## 7. What we learned

Observability lets us understand what happens inside an agent run
instead of seeing only the final answer.

For example, the first run showed:

-   Total agent execution duration: 1.098 seconds.
-   LLM generation duration: 0.846 seconds.
-   Memory retrieval duration: 0.192 seconds.
-   Document retrieval duration: 0.193 seconds.
-   Input tokens: 534.
-   Output tokens: 73.

The tool test then showed that the `calculate` tool was called
successfully and that its execution duration was recorded.

This is useful when debugging slow agent runs, investigating tool
failures, tracking LLM usage, and monitoring the application.

------------------------------------------------------------------------

## 8. Final status

**Day 17 core observability implementation and the tested metrics are
working.**

The following areas remain as additional verification rather than
confirmed results from the tests above:

1.  Capture and inspect an actual structured JSON log entry.
2.  Trigger a failed agent run and inspect its recorded status and logs.
3.  Cancel an active run and inspect cancellation-related observability.
4.  Verify that the metrics behave as expected across multiple runs and
    after an API restart.

These are useful hardening tests. They should not be confused with the
successful metrics and tool tests already completed.
