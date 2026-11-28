DROP INDEX "memories_unique_content_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "memories_unique_content_idx" ON "memories" USING btree ("user_id","kind","normalized_content");