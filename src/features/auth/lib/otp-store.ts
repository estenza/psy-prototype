export type OtpStoreDatabase = {
  exec(sql: string): void;
  prepare(sql: string): { get(...values: unknown[]): unknown; run(...values: unknown[]): { changes: number } };
};

export function consumeOtpCodeSqlite(database: OtpStoreDatabase, {
  codeHash, email, maxAttempts, now, purpose,
}: { codeHash: string; email: string; maxAttempts: number; now: string; purpose: string }) {
  database.exec("BEGIN IMMEDIATE");
  try {
    const row = database.prepare(
      `SELECT id, attempts FROM auth_otp_codes
       WHERE email = ? AND purpose = ? AND used_at IS NULL
         AND expires_at > ? AND attempts < ? AND code_hash = ?
       ORDER BY created_at DESC LIMIT 1`,
    ).get(email, purpose, now, maxAttempts, codeHash) as { id: string; attempts: number } | undefined;
    if (!row) {
      database.exec("COMMIT");
      return null;
    }
    const updated = database.prepare(
      "UPDATE auth_otp_codes SET used_at = ? WHERE id = ? AND used_at IS NULL",
    ).run(now, row.id);
    database.exec("COMMIT");
    return updated.changes === 1 ? row : null;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function recordOtpFailureSqlite(database: OtpStoreDatabase, {
  id, maxAttempts, now,
}: { id: string; maxAttempts: number; now: string }) {
  database.exec("BEGIN IMMEDIATE");
  try {
    const row = database.prepare(
      "SELECT id FROM auth_otp_codes WHERE id = ? AND used_at IS NULL AND expires_at > ? AND attempts < ?",
    ).get(id, now, maxAttempts) as { id: string } | undefined;
    if (!row) {
      database.exec("COMMIT");
      return null;
    }
    const result = database.prepare(
      "UPDATE auth_otp_codes SET attempts = attempts + 1 WHERE id = ? AND used_at IS NULL AND attempts < ?",
    ).run(id, maxAttempts);
    const attempts = result.changes !== 1 ? null : (database.prepare("SELECT attempts FROM auth_otp_codes WHERE id = ?")
      .get(id) as { attempts: number }).attempts;
    database.exec("COMMIT");
    return attempts;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}
