# Personal AI Agent

A Personal AI Agent is an intelligent assistant that can
remember information about its user.

## Architecture

The application uses:

- TypeScript
- LangGraph
- PostgreSQL
- pgvector
- Drizzle ORM
- Local embeddings

## Retrieval Augmented Generation

RAG allows an AI agent to retrieve relevant information
from external documents before generating an answer.

The process includes:

1. Loading documents.
2. Extracting text.
3. Splitting text into chunks.
4. Generating embeddings.
5. Storing vectors in PostgreSQL.
6. Retrieving relevant chunks.