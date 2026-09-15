export type SqlScalar = string | null;
export type SqlRow = Record<string, SqlScalar>;

export type ParsedInsert = {
  table: string;
  columns: string[];
  rows: SqlRow[];
};

function decodeMySqlString(value: string): string {
  let decoded = "";
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character !== "\\" || index + 1 >= value.length) {
      decoded += character;
      continue;
    }
    const escaped = value[index + 1];
    index += 1;
    decoded += ({ "0": "\0", b: "\b", n: "\n", r: "\r", t: "\t", Z: "\x1a" } as Record<string, string>)[escaped] ?? escaped;
  }
  return decoded;
}

function scalar(token: string): SqlScalar {
  const trimmed = token.trim();
  if (/^NULL$/iu.test(trimmed)) return null;
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return decodeMySqlString(trimmed.slice(1, -1));
  }
  return trimmed;
}

function parseValues(source: string, start: number, columns: string[]): { rows: SqlRow[]; end: number } {
  const rows: SqlRow[] = [];
  let row: SqlScalar[] = [];
  let token = "";
  let depth = 0;
  let quoted = false;
  let escaped = false;

  const pushValue = () => {
    row.push(scalar(token));
    token = "";
  };

  for (let index = start; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      token += character;
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === "'") quoted = false;
      continue;
    }
    if (character === "'") {
      quoted = true;
      token += character;
      continue;
    }
    if (character === "(" && depth === 0) {
      depth = 1;
      row = [];
      token = "";
      continue;
    }
    if (character === "(" && depth > 0) {
      depth += 1;
      token += character;
      continue;
    }
    if (character === ")" && depth === 1) {
      pushValue();
      if (row.length !== columns.length) {
        throw new Error(`Expected ${columns.length} values, received ${row.length}.`);
      }
      rows.push(Object.fromEntries(columns.map((column, valueIndex) => [column, row[valueIndex]])));
      depth = 0;
      token = "";
      continue;
    }
    if (character === ")" && depth > 1) {
      depth -= 1;
      token += character;
      continue;
    }
    if (character === "," && depth === 1) {
      pushValue();
      continue;
    }
    if (character === ";" && depth === 0) return { rows, end: index + 1 };
    if (depth > 0) token += character;
  }
  throw new Error("Unterminated INSERT statement.");
}

export function parseMySqlDump(source: string, expectedTable?: string): ParsedInsert {
  const insertPattern = /INSERT\s+INTO\s+`([^`]+)`\s*\(([^)]+)\)\s*VALUES\s*/giu;
  const rows: SqlRow[] = [];
  let table: string | undefined;
  let columns: string[] | undefined;
  let match: RegExpExecArray | null;

  while ((match = insertPattern.exec(source)) !== null) {
    const insertTable = match[1];
    if (expectedTable && insertTable !== expectedTable) continue;
    const insertColumns = [...match[2].matchAll(/`([^`]+)`/gu)].map((column) => column[1]);
    if (!insertColumns.length) throw new Error(`INSERT for ${insertTable} has no columns.`);
    if (table && (table !== insertTable || columns?.join("\0") !== insertColumns.join("\0"))) {
      throw new Error("Dump contains incompatible INSERT statements.");
    }
    table = insertTable;
    columns = insertColumns;
    const parsed = parseValues(source, insertPattern.lastIndex, insertColumns);
    rows.push(...parsed.rows);
    insertPattern.lastIndex = parsed.end;
  }

  if (!table || !columns) throw new Error(`No INSERT data found${expectedTable ? ` for ${expectedTable}` : ""}.`);
  return { table, columns, rows };
}
