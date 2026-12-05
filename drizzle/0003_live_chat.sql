CREATE TABLE "support_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bot_id" uuid NOT NULL,
	"chat_id" bigint NOT NULL,
	"direction" text NOT NULL,
	"owner_message_id" bigint,
	"text" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_bot_id_bots_id_fk" FOREIGN KEY ("bot_id") REFERENCES "public"."bots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "support_bot_owner_msg" ON "support_messages" USING btree ("bot_id","owner_message_id");--> statement-breakpoint
CREATE INDEX "support_bot_time" ON "support_messages" USING btree ("bot_id","created_at");
--> statement-breakpoint
-- Like every other table: only the app's own database role may read it (see 0001_enable_rls.sql).
ALTER TABLE "support_messages" ENABLE ROW LEVEL SECURITY;