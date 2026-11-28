CREATE TABLE "memory_embeddings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"memory_id" uuid NOT NULL,
	"model" text NOT NULL,
	"dimensions" integer DEFAULT 384 NOT NULL,
	"embedding" vector(384) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "memory_embeddings" ADD CONSTRAINT "memory_embeddings_memory_id_memories_id_fk" FOREIGN KEY ("memory_id") REFERENCES "public"."memories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "memory_embeddings_memory_model_idx" ON "memory_embeddings" USING btree ("memory_id","model");--> statement-breakpoint
CREATE INDEX "memory_embeddings_model_idx" ON "memory_embeddings" USING btree ("model");

CREATE INDEX IF NOT EXISTS memory_embeddings_hnsw_idx
    ON memory_embeddings
    USING hnsw (embedding vector_cosine_ops);