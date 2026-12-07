import { describe, expect, it } from "vitest";
import { buildImportErrorCsv, csvCell } from "./csv-report";

describe("import error CSV", () => {
  it.each(["=1+1", "+SUM(A1)", "-1+2", "@SUM(A1)", "  =1+1", "\t=1+1", "\r=1+1"])(
    "neutralizes formula prefix %j",
    (value) => {
      expect(csvCell(value)).toBe(`"'${value.replaceAll('"', '""')}"`);
    },
  );

  it("quotes delimiters and line breaks in the downloadable report", () => {
    expect(
      buildImportErrorCsv([
        { rowNumber: 2, errorMessage: 'bad,"row"', rawData: { nome: "João\nSilva" } },
      ]),
    ).toContain('"bad,""row"""');
  });
});
