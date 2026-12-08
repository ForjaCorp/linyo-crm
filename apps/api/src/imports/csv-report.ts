export function csvCell(value: unknown): string {
  let text = value == null ? "" : String(value);
  const firstSignificantCharacter = [...text.trimStart()].find(
    (character) => character.charCodeAt(0) > 32,
  );
  if (firstSignificantCharacter && "=+-@".includes(firstSignificantCharacter)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function buildImportErrorCsv(
  rows: Array<{ rowNumber: number; errorMessage: string; rawData: unknown }>,
): string {
  const lines = [
    ["Linha", "Erro", "Dados"],
    ...rows.map((row) => [row.rowNumber, row.errorMessage, JSON.stringify(row.rawData)]),
  ];
  return `\uFEFF${lines.map((line) => line.map(csvCell).join(",")).join("\r\n")}`;
}
