import { inflateRawSync } from "node:zlib";
import { BadRequestException } from "@nestjs/common";

export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 50_000;
const MAX_XLSX_UNPACKED_BYTES = 50 * 1024 * 1024;
export type Spreadsheet = { headers: string[]; rows: string[][] };

function decodeText(bytes: Buffer): string {
  const input = bytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))
    ? bytes.subarray(3)
    : bytes;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(input);
  } catch {
    return new TextDecoder("windows-1252").decode(input);
  }
}

function parseCsv(text: string): string[][] {
  const sample = text.split(/\r?\n/, 5).join("\n");
  const delimiter = [",", ";", "\t"].sort(
    (a, b) => sample.split(b).length - sample.split(a).length,
  )[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === delimiter) {
      row.push(field);
      if (row.length > 100)
        throw new BadRequestException("A planilha pode ter no máximo 100 colunas.");
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      if (row.length > 100)
        throw new BadRequestException("A planilha pode ter no máximo 100 colunas.");
      field = "";
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      if (rows.length > MAX_IMPORT_ROWS + 1)
        throw new BadRequestException("A planilha excede o limite de 50 mil linhas.");
    } else field += char;
  }
  if (quoted) throw new BadRequestException("A planilha CSV contém aspas sem fechamento.");
  row.push(field);
  if (row.length > 100) throw new BadRequestException("A planilha pode ter no máximo 100 colunas.");
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function xmlEntities(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity: string) => {
    if (entity[0] === "#")
      return String.fromCodePoint(
        entity[1].toLowerCase() === "x"
          ? Number.parseInt(entity.slice(2), 16)
          : Number(entity.slice(1)),
      );
    return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[entity] ?? "";
  });
}

function zipEntries(bytes: Buffer): Map<string, Buffer> {
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i -= 1) {
    if (bytes.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new BadRequestException("Arquivo XLSX inválido.");
  const count = bytes.readUInt16LE(eocd + 10);
  let offset = bytes.readUInt32LE(eocd + 16);
  let unpackedBytes = 0;
  const files = new Map<string, Buffer>();
  for (let i = 0; i < count; i += 1) {
    if (bytes.readUInt32LE(offset) !== 0x02014b50)
      throw new BadRequestException("Arquivo XLSX inválido.");
    const method = bytes.readUInt16LE(offset + 10);
    const compressedSize = bytes.readUInt32LE(offset + 20);
    const uncompressedSize = bytes.readUInt32LE(offset + 24);
    const nameLength = bytes.readUInt16LE(offset + 28);
    const extraLength = bytes.readUInt16LE(offset + 30);
    const commentLength = bytes.readUInt16LE(offset + 32);
    const localOffset = bytes.readUInt32LE(offset + 42);
    const name = bytes.toString("utf8", offset + 46, offset + 46 + nameLength);
    if (
      (name === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(name)) &&
      !name.endsWith("/")
    ) {
      unpackedBytes += uncompressedSize;
      if (unpackedBytes > MAX_XLSX_UNPACKED_BYTES)
        throw new BadRequestException("O conteúdo XLSX descompactado excede 50 MiB.");
      if (bytes.readUInt32LE(localOffset) !== 0x04034b50)
        throw new BadRequestException("Arquivo XLSX inválido.");
      const localNameLength = bytes.readUInt16LE(localOffset + 26);
      const localExtraLength = bytes.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + localNameLength + localExtraLength;
      const compressed = bytes.subarray(start, start + compressedSize);
      const result =
        method === 0
          ? compressed
          : method === 8
            ? inflateRawSync(compressed, { maxOutputLength: 50 * 1024 * 1024 })
            : null;
      if (!result) throw new BadRequestException("Formato de compactação XLSX não suportado.");
      files.set(name, result);
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

function parseXlsx(bytes: Buffer): string[][] {
  const files = zipEntries(bytes);
  const sharedXml = files.get("xl/sharedStrings.xml")?.toString("utf8") ?? "";
  const shared = [...sharedXml.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map(([, item]) =>
    [...item.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
      .map(([, text]) => xmlEntities(text))
      .join(""),
  );
  const sheetPath = [...files.keys()]
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort()[0];
  if (!sheetPath) throw new BadRequestException("O arquivo XLSX não contém uma planilha legível.");
  const xml = files.get(sheetPath)?.toString("utf8") ?? "";
  const rows: string[][] = [];
  for (const [, rowXml] of xml.matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const [, cellAttrs, cellXml] of rowXml.matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
      const ref = /\br="([A-Z]+)\d+"/.exec(cellAttrs)?.[1];
      if (!ref) continue;
      let col = 0;
      for (const char of ref) col = col * 26 + char.charCodeAt(0) - 64;
      if (col > 100) throw new BadRequestException("A planilha pode ter no máximo 100 colunas.");
      const index = col - 1;
      const value = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(cellXml)?.[1];
      const inline = [...cellXml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
        .map(([, text]) => xmlEntities(text))
        .join("");
      const decoded =
        /\bt="s"/.test(cellAttrs) && value
          ? (shared[Number(value)] ?? "")
          : inline || (value ? xmlEntities(value) : "");
      row[index] = decoded;
    }
    if (row.some((value) => value?.trim())) rows.push(row.map((value) => value ?? ""));
    if (rows.length > MAX_IMPORT_ROWS + 1)
      throw new BadRequestException("A planilha excede o limite de 50 mil linhas.");
  }
  return rows;
}

export function parseSpreadsheet(bytes: Buffer, filename: string): Spreadsheet {
  if (bytes.length > MAX_IMPORT_FILE_BYTES)
    throw new BadRequestException("O arquivo deve ter no máximo 10 MiB.");
  const extension = filename.toLowerCase().split(".").pop();
  if (extension !== "csv" && extension !== "xlsx")
    throw new BadRequestException("Envie um arquivo CSV ou XLSX.");
  let parsed: string[][];
  try {
    parsed = extension === "csv" ? parseCsv(decodeText(bytes)) : parseXlsx(bytes);
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException("A planilha está inválida ou corrompida.");
  }
  if (parsed.length < 2)
    throw new BadRequestException("A planilha precisa ter cabeçalho e ao menos uma linha.");
  const headers = parsed[0].map((header) => header.trim());
  if (!headers.some(Boolean) || headers.some((header) => !header))
    throw new BadRequestException("Todos os cabeçalhos da planilha precisam ter nome.");
  if (headers.length > 100)
    throw new BadRequestException("A planilha pode ter no máximo 100 colunas.");
  if (new Set(headers.map((header) => header.toLowerCase())).size !== headers.length)
    throw new BadRequestException("A planilha não pode ter cabeçalhos repetidos.");
  if (parsed.length - 1 > MAX_IMPORT_ROWS)
    throw new BadRequestException("A planilha excede o limite de 50 mil linhas.");
  return {
    headers,
    rows: parsed.slice(1).map((row) => headers.map((_, index) => row[index] ?? "")),
  };
}
