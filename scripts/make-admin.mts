// Gives an existing account the admin role.  Usage: npm run make-admin -- someone@example.com
import postgres from "postgres";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error("Usage: npm run make-admin -- <email>");
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const sql = postgres(url, { max: 1, prepare: false });
const rows = await sql`update users set role = 'admin' where email = ${email} returning id`;
await sql.end();
console.log(rows.length ? `${email} is now an admin.` : `No account with the email ${email}.`);
