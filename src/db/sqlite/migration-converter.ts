export function convertPostgresMigrationToSqlite(postgresSql: string): string {
  return postgresSql
    .replace(/-->\s*statement-breakpoint/g, ';\n')
    .replace(/CREATE TABLE IF NOT EXISTS/gi, 'CREATE TABLE IF NOT EXISTS')
    .replace(/\bbigserial\s+PRIMARY KEY\s+NOT NULL\b/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT')
    .replace(/::\s*(jsonb|text\[\])/gi, '')
    .replace(/\buuid\b/gi, 'TEXT')
    .replace(/\bjsonb\b/gi, 'TEXT')
    .replace(/\btext\[\]/gi, 'TEXT')
    .replace(/\btimestamp with time zone\b/gi, 'TEXT')
    .replace(/\btimestamp without time zone\b/gi, 'TEXT')
    .replace(/\btimestamp\b/gi, 'TEXT')
    .replace(/\bnumeric\s*\(\s*\d+\s*,\s*\d+\s*\)/gi, 'REAL')
    .replace(/\bbigint\b/gi, 'INTEGER')
    .replace(/\bboolean\b/gi, 'INTEGER')
    .replace(/\bDEFAULT\s+gen_random_uuid\(\)\s*/gi, '')
    .replace(/\bDEFAULT\s+now\(\)/gi, 'DEFAULT CURRENT_TIMESTAMP')
    .replace(/\s+USING\s+btree\s*/gi, ' ')
    .replace(/;\s*;/g, ';')
    .replace(/;\s*$/g, '')
    .trim();
}
