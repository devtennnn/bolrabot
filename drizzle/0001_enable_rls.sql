-- Supabase exposes the public schema through its REST API; with RLS on and no policies, only the app's own
-- database role (which bypasses RLS) can read or write these tables.
ALTER TABLE "activity_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bot_chats" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bot_modules" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bots" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payment_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
