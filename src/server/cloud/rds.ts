/**
 * Amazon RDS (Postgres/MySQL) — placeholder for structured bill rows.
 * Point `DATABASE_URL` at an RDS instance and swap JSON file storage for Prisma/Drizzle.
 */
export function rdsConnectionHint(): string | null {
  return process.env.DATABASE_URL?.trim() || null;
}
