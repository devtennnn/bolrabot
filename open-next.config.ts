// OpenNext adapter config for Cloudflare Workers (https://opennext.js.org/cloudflare).
// Every page renders per request (they read the session cookie), so no incremental cache is configured.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
