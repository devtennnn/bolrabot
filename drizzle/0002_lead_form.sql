CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bot_id" uuid NOT NULL,
	"chat_id" bigint NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"username" text,
	"answers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bot_chats" ADD COLUMN "state" jsonb;--> statement-breakpoint
ALTER TABLE "bots" ADD COLUMN "notify_chat_id" bigint;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_bot_id_bots_id_fk" FOREIGN KEY ("bot_id") REFERENCES "public"."bots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leads_bot_time" ON "leads" USING btree ("bot_id","created_at");--> statement-breakpoint
-- Like every other table: only the app's own database role may read it (see 0001_enable_rls.sql).
ALTER TABLE "leads" ENABLE ROW LEVEL SECURITY;