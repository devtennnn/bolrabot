// Imported first by tests that load server modules: the database pool is created on import but never connects
// unless a query runs, so a placeholder address is enough.
process.env.DATABASE_URL ||= "postgres://test@127.0.0.1:1/test";
