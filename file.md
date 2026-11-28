user-id = 6afa7792-f6a6-410c-9c4b-4972638559b5

conv-id = d17cacff-4d67-4d74-ae03-85ea04e8ac79


curl -s -X POST http://localhost:4000/api/conversations/d17cacff-4d67-4d74-ae03-85ea04e8ac79/agent-runs \
-H "Content-Type: application/json" \
-H "x-user-id: 6afa7792-f6a6-410c-9c4b-4972638559b5" \
-d '{"message": "What is my name, what am I learning, and which database does my project use according to my document?"}'


curl -s -X POST http://localhost:4000/api/conversations/<second conversation id>/agent-runs \
-H "Content-Type: application/json" \
-H "x-user-id: <new user id>" \
-d '{"message": "What is my name, what am I lea rning, and which database does my project use according to my document?"}'



mohamedkhalifa@192 personal-ai-agent % USER=6afa7792-f6a6-410c-9c4b-4972638559b5

ask() {
CONV=$(docker exec -i personal-agent-db psql -U agent -d personal_agent -q -t -A \
-c "INSERT INTO conversations (user_id, title) VALUES ('$USER', 'calibrate') RETURNING id;" | head -1)
echo "Q: $1"
curl -s -X POST http://localhost:4000/api/conversations/$CONV/agent-runs \
-H "Content-Type: application/json" -H "x-user-id: $USER" \
-d "{\"message\": \"$1\"}"
echo
}

ask "What is my name?"
ask "What am I learning?"
ask "Which database does the project use?"
ask "What technologies does the Personal AI Agent use?"
ask "What is the capital of France?"
ask "Tell me a joke"
ask "How do I bake bread?"

Q: What is my name?
{"data":{"runId":"c71a280e-ac5e-4729-84ab-bf096fbe3f9e","conversationId":"81ee8ac0-8d82-4f7a-a207-a42fd7195c72","userMessageId":"b89ac4ad-fba4-469a-a0a1-156ccfdb0d7f","assistantResponse":"Mohamed","status":"completed","iterationCount":1,"toolCallCount":0}}

Q: What am I learning?
{"data":{"runId":"0a6fb0a9-701c-431e-92b3-362e890c5521",
"conversationId":"8544186f-fbb4-4f6b-a002-f46ad841d136",
"userMessageId":"63e2aa0c-d2a0-4d07-9bbd-7f83f318e3e0",
"assistantResponse":"You are learning fullstack development.","status":"completed","iterationCount":1,"toolCallCount":0}}
Q: Which database does the project use?
{"data":{"runId":"144ff499-7ad0-410c-85e3-19a16ec8fe2e","conversationId":"b4ec4cb5-216d-4ff1-b044-cb3fc94cca54","userMessageId":"2cd97108-164d-4ca0-b88a-1e59a5bf13a8","assistantResponse":"The project uses PostgreSQL as its database.","status":"completed","iterationCount":1,"toolCallCount":0}}
Q: What technologies does the Personal AI Agent use?
{"data":{"runId":"9c30292e-658d-45b9-a4ff-0b407f3fdcec","conversationId":"61cf0152-c335-44f7-8ad0-ec14bc521066","userMessageId":"9b11bd82-fa93-4323-ba98-e1861cd12bd9","assistantResponse":"The Personal AI Agent is built with TypeScript, uses LangGraph for workflow orchestration, relies on PostgreSQL as the database, employs pgvector for vector storage, uses Drizzle ORM for database interactions, and incorporates local embeddings for retrieval‑augmented generation.","status":"completed","iterationCount":1,"toolCallCount":0}}
Q: What is the capital of France?
{"data":{"runId":"a5079501-a2ad-4b63-b980-e159904a95d3","conversationId":"6ba3cb3a-29a3-4a83-b520-7b0f98ba561a","userMessageId":"abd71bf3-8a9d-4e9d-bfff-b1cfd7e2489d","assistantResponse":"The capital of France is Paris.","status":"completed","iterationCount":1,"toolCallCount":0}}
Q: Tell me a joke
{"data":{"runId":"649ed83c-1167-41ac-be96-338b68997002","conversationId":"589f04bb-2a24-4600-a8e9-d06fd114e3ac","userMessageId":"0d50879b-304b-4195-aab2-8006cfec3172","assistantResponse":"Why did the scarecrow win an award? Because he was outstanding in his field.","status":"completed","iterationCount":1,"toolCallCount":0}}
Q: How do I bake bread?
{"data":{"runId":"01165cf0-1b7e-4541-89b2-50054f65b77d","conversationId":"ea6622a9-0932-425f-857e-90338845ec31","userMessageId":"19b00d11-fa0e-4477-9630-370df6f4eb09","assistantResponse":"To bake a basic loaf of bread, start by mixing 3 cups of all‑purpose flour, 1 cup of warm water (about 110°F), 1 tablespoon of sugar, 1 teaspoon of salt, and 2 teaspoons of active dry yeast in a large bowl; stir until a shaggy dough forms. Knead the dough on a lightly floured surface for about 8–10 minutes until it becomes smooth and elastic, then place it in a greased bowl, cover with a damp cloth, and let it rise in a warm spot for 1–1.5 hours until doubled in size. Punch the dough down, shape it into a loaf, and place it on a parchment‑lined baking sheet or in a loaf pan. Let it rise again for 30–45 minutes. Preheat your oven to 375°F (190°C) and bake the loaf for 25–30 minutes, or until the crust is golden brown and the loaf sounds hollow when tapped on the bottom. Let it cool on a rack before slicing.","status":"completed","iterationCount":1,"toolCallCount":0}}
mohamedkhalifa@192 personal-ai-agent % 