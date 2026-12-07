import { deflateRawSync } from "node:zlib";
import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { parseSpreadsheet } from "./spreadsheet-parser";

function xlsxFixture(files: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = Buffer.from(name);
    const data = deflateRawSync(Buffer.from(content));
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(Buffer.byteLength(content), 22);
    local.writeUInt16LE(nameBytes.length, 26);
    locals.push(local, nameBytes, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(Buffer.byteLength(content), 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);
    offset += local.length + nameBytes.length + data.length;
  }
  const centralSize = centrals.reduce((total, buffer) => total + buffer.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

describe("parseSpreadsheet", () => {
  it("parses UTF-8 and semicolon CSV with quotes and embedded newlines", () => {
    expect(
      parseSpreadsheet(
        Buffer.from('nome;telefone\r\n"João; Silva";82999999999\r\n"Maria\nSouza";81988888888'),
        "leads.csv",
      ),
    ).toEqual({
      headers: ["nome", "telefone"],
      rows: [
        ["João; Silva", "82999999999"],
        ["Maria\nSouza", "81988888888"],
      ],
    });
  });

  it("rejects files exceeding the upload limit, wrong extensions and duplicate columns", () => {
    expect(() => parseSpreadsheet(Buffer.alloc(10 * 1024 * 1024 + 1), "leads.csv")).toThrow(
      BadRequestException,
    );
    expect(() => parseSpreadsheet(Buffer.from("x"), "leads.xls")).toThrow(BadRequestException);
    expect(() => parseSpreadsheet(Buffer.from("nome,nome\na,b"), "leads.csv")).toThrow(
      BadRequestException,
    );
  });

  it("rejects CSV and XLSX columns beyond the limit before expanding rows", () => {
    const csv = `${Array.from({ length: 101 }, (_, index) => `h${index}`).join(",")}\na,b`;
    expect(() => parseSpreadsheet(Buffer.from(csv), "leads.csv")).toThrow("100 colunas");
    const xlsx = xlsxFixture({
      "xl/worksheets/sheet1.xml":
        '<worksheet><sheetData><row r="1"><c r="CW1" t="inlineStr"><is><t>telefone</t></is></c></row><row r="2"><c r="CW2"><v>82999999999</v></c></row></sheetData></worksheet>',
    });
    expect(() => parseSpreadsheet(xlsx, "leads.xlsx")).toThrow("100 colunas");
  });

  it("rejects malformed quoted CSV", () => {
    expect(() =>
      parseSpreadsheet(Buffer.from('nome,telefone\n"João,82999999999'), "leads.csv"),
    ).toThrow(BadRequestException);
  });

  it("parses XLSX shared and inline strings", () => {
    const file = xlsxFixture({
      "xl/sharedStrings.xml": "<sst><si><t>telefone</t></si></sst>",
      "xl/worksheets/sheet1.xml":
        '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>nome</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>82999999999</t></is></c><c r="B2" t="inlineStr"><is><t>João</t></is></c></row></sheetData></worksheet>',
    });
    expect(parseSpreadsheet(file, "leads.xlsx")).toEqual({
      headers: ["telefone", "nome"],
      rows: [["82999999999", "João"]],
    });
  });
});
