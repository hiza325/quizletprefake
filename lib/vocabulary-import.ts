import type { CardInput } from "./study";

export const maxImportCards = 500;
export const maxImportBytes = 1024 * 1024;
export type ImportRow = CardInput & { line: number };

function csvDelimiter(text: string) {
  const counts = new Map([[",", 0], [";", 0], ["\t", 0]]);
  let quoted = false;
  for (const char of text.trimStart()) {
    if (char === '"') quoted = !quoted;
    if (quoted) continue;
    if (char === "\n" || char === "\r") break;
    if (counts.has(char)) counts.set(char, counts.get(char)! + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}

function delimitedRows(text: string, delimiter: string) {
  const rows: { line: number; fields: string[] }[] = [];
  let line = 1;
  let rowLine = 1;
  let fields: string[] = [];
  let field = "";
  let mode: "plain" | "quoted" | "closed" = "plain";

  function finishField() {
    fields.push(field.trim());
    field = "";
    mode = "plain";
  }

  function finishRow() {
    finishField();
    if (fields.some(Boolean)) rows.push({ line: rowLine, fields });
    fields = [];
  }

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (mode === "quoted") {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') {
        mode = "closed";
      } else {
        field += char;
        if (char === "\n") line++;
      }
    } else if (char === delimiter) {
      finishField();
    } else if (char === "\n") {
      finishRow();
      rowLine = ++line;
    } else if (mode === "closed") {
      if (char !== " " && char !== "\t") throw new Error(`Dòng ${rowLine} có dấu ngoặc kép sai định dạng.`);
    } else if (char === '"' && !field.trim()) {
      field = "";
      mode = "quoted";
    } else {
      field += char;
    }
  }
  if (mode === "quoted") throw new Error(`Dòng ${rowLine} thiếu dấu ngoặc kép đóng.`);
  finishRow();
  return rows;
}

function isHeader(fields: string[]) {
  const [first, second] = fields.map((field) => field.normalize("NFC").toLocaleLowerCase("vi"));
  return ["english", "word", "term", "từ", "tiếng anh"].includes(first)
    && ["vietnamese", "meaning", "translation", "definition", "nghĩa", "nghĩa tiếng việt", "tiếng việt"].includes(second);
}

export function parseVocabulary(text: string, filename: string): ImportRow[] {
  const extension = filename.split(".").at(-1)?.toLowerCase();
  if (!extension || !["csv", "tsv", "txt"].includes(extension)) {
    throw new Error("Hãy chọn tệp CSV, TSV hoặc TXT.");
  }
  const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (normalized.includes("\0")) throw new Error("Hãy lưu tệp văn bản với mã hóa UTF-8 rồi thử lại.");
  const rows = extension === "csv"
    ? delimitedRows(normalized, csvDelimiter(normalized))
    : extension === "tsv" || normalized.split("\n").find((line) => line.trim())?.includes("\t")
      ? delimitedRows(normalized, "\t")
      : normalized.split("\n").flatMap((value, index) => value.trim()
        ? [{ line: index + 1, fields: value.split(" - ").map((field) => field.trim()) }]
        : []);
  if (rows.length && isHeader(rows[0].fields)) rows.shift();
  if (!rows.length) throw new Error("Tệp chưa có từ vựng để nhập.");
  if (rows.length > maxImportCards) throw new Error(`Mỗi tệp có thể nhập tối đa ${maxImportCards} thẻ.`);
  return rows.map(({ line, fields }) => {
    if (fields.length > 3) {
      throw new Error(`Dòng ${line} có hơn 3 cột. Kiểm tra dấu phân cách hoặc đặt nội dung chứa dấu phân cách trong ngoặc kép khi dùng CSV.`);
    }
    const [english = "", vietnamese = "", example = ""] = fields;
    return { line, english, vietnamese, example };
  });
}

export function importRowIssue({ english, vietnamese, example }: CardInput) {
  if (!english.trim() || !vietnamese.trim()) return "Cần có từ tiếng Anh và nghĩa tiếng Việt.";
  if ([...english.trim()].length > 150) return "Từ tiếng Anh dài quá 150 ký tự.";
  if ([...vietnamese.trim()].length > 250) return "Nghĩa tiếng Việt dài quá 250 ký tự.";
  if ([...example.trim()].length > 500) return "Câu ví dụ dài quá 500 ký tự.";
  return "";
}
