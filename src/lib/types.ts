// Loosely typed rows keep the demo codebase small; the DB (constraints + RLS) is the source of truth.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
export type Role = "admin" | "project_manager" | "site_engineer" | "purchase" | "finance";
