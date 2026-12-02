curl -X POST \
http://localhost:4000/api/conversations/30cab23b-6339-4c28-8027-c4c9f55f63ae/agent-runs \
-H "Content-Type: application/json" \
-H "x-user-id:  6afa7792-f6a6-410c-9c4b-4972638559b5" \
-d '{
"message": "What do you know about my current project?"
}'

{"data":{"runId":"b85fa949-1312-4dd1-9ef4-7aa131c64f9e",
"conversationId":"30cab23b-6339-4c28-8027-c4c9f55f63ae",
"userMessageId":"48827af8-14fd-487a-901c-291ddb61e016",
"assistantResponse":"You’re working on a project named Orion, which you’re developing in Rust, and you’re also learning full‑stack development.",
"status":"completed","iterationCount":1,"toolCallCount":0}}%:36:00.354Z",
