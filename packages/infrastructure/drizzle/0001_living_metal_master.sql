CREATE EXTENSION IF NOT EXISTS vector;

CREATE TYPE "public"."memory_category" AS ENUM('profile', 'preference', 'skill', 'goal', 'project', 'constraint', 'fact');--> statement-breakpoint
CREATE TYPE "public"."memory_kind" AS ENUM('semantic', 'episodic');--> statement-breakpoint
CREATE TABLE "memories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" "memory_kind" NOT NULL,
	"category" "memory_category" NOT NULL,
	"content" text NOT NULL,
	"normalized_content" text NOT NULL,
	"confidence" real NOT NULL,
	"importance" real DEFAULT 0.5 NOT NULL,
	"occurred_at" date,
	"source_message_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "memories" ADD CONSTRAINT "memories_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memories" ADD CONSTRAINT "memories_source_message_id_messages_id_fk" FOREIGN KEY ("source_message_id") REFERENCES "public"."messages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "memories_user_id_idx" ON "memories" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "memories_user_category_idx" ON "memories" USING btree ("user_id","category");--> statement-breakpoint
CREATE INDEX "memories_user_kind_idx" ON "memories" USING btree ("user_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "memories_unique_content_idx" ON "memories" USING btree ("user_id","kind","category","normalized_content");