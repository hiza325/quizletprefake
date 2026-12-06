"use client";

import { useRef, useState } from "react";
import { FileUp, Trash2 } from "lucide-react";
import { importRowIssue, maxImportBytes, maxImportCards, parseVocabulary, type ImportRow } from "@/lib/vocabulary-import";
import type { CardInput } from "@/lib/study";
import { EditorDialog } from "./editors";

export function ImportEditor({ busy, error, onClose, onSave }: {
  busy: boolean; error: string; onClose: () => void;
  onSave: (id: string, title: string, cards: CardInput[]) => void;
}) {
  const [title, setTitle] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const readVersion = useRef(0);
  const requestId = useRef("");
  const invalid = rows.filter(importRowIssue).length;

  async function loadFile(file?: File) {
    const version = ++readVersion.current;
    requestId.current = "";
    setRows([]);
    setFileError("");
    setSubmitError("");
    setReading(Boolean(file));
    if (!file) return;
    try {
      if (file.size > maxImportBytes) throw new Error("Tệp vượt quá giới hạn 1 MB.");
      const bytes = await file.arrayBuffer();
      if (version !== readVersion.current) return;
      let text;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        throw new Error("Hãy lưu tệp ở định dạng UTF-8 rồi thử lại.");
      }
      setRows(parseVocabulary(text, file.name));
      setTitle(file.name.replace(/\.[^.]*$/, "").trim().slice(0, 80));
    } catch (issue) {
      if (version === readVersion.current) setFileError(issue instanceof Error ? issue.message : "Không đọc được tệp.");
    } finally {
      if (version === readVersion.current) setReading(false);
    }
  }

  function editRow(line: number, key: keyof CardInput, value: string) {
    setSubmitError("");
    setRows((items) => items.map((item) => item.line === line ? { ...item, [key]: value } : item));
  }

  return <EditorDialog title="Nhập bộ thẻ từ tệp" onClose={onClose} wide>
    <form className="editor-form" onSubmit={(event) => {
      event.preventDefault();
      if (reading || busy || !rows.length) return;
      if (!title.trim() || invalid) {
        setSubmitError(!title.trim() ? "Hãy nhập tên bộ thẻ." : "Hãy sửa hoặc bỏ các dòng được đánh dấu.");
        return;
      }
      requestId.current ||= crypto.randomUUID();
      onSave(requestId.current, title.trim(), rows.map(({ english, vietnamese, example }) => ({
        english: english.trim(), vietnamese: vietnamese.trim(), example: example.trim(),
      })));
    }}>
      <fieldset className="import-fields" disabled={busy}>
        <div className="import-file">
          <FileUp size={22} aria-hidden />
          <label>Tệp từ vựng
            <input type="file" accept=".csv,.tsv,.txt" onChange={(e) => void loadFile(e.target.files?.[0])} />
          </label>
          <p>CSV, TSV hoặc TXT UTF-8 · Tối đa {maxImportCards} thẻ, 1 MB.</p>
          <p>Thứ tự cột: tiếng Anh, nghĩa tiếng Việt, câu ví dụ (tùy chọn). Với TXT, mỗi dòng có thể là một từ hoặc <code>hello - xin chào</code>.</p>
        </div>
        {reading && <p role="status">Đang đọc tệp…</p>}
        {fileError && <p className="form-error" role="alert">{fileError}</p>}
        {rows.length > 0 && <>
          <label>Tên bộ thẻ<input value={title} maxLength={80} required onChange={(e) => { setTitle(e.target.value); setSubmitError(""); }} /></label>
          <div className="import-preview-header"><h3>Xem trước</h3><p role="status">{rows.length} thẻ{invalid ? ` · ${invalid} dòng cần sửa` : ""}</p></div>
          {invalid > 0 && <p className="import-hint">Bạn có thể điền nghĩa tiếng Việt còn thiếu ngay bên dưới.</p>}
          <ol className="import-preview" aria-label="Các dòng từ vựng">
            {rows.map((row) => {
              const issue = importRowIssue(row);
              return <li key={row.line} className="import-row">
                <div className="import-row-heading">
                  <span>Dòng {row.line}</span>
                  <button type="button" className="icon-button delete-button" aria-label={`Bỏ dòng ${row.line}`} onClick={() => {
                    setSubmitError("");
                    setRows((items) => items.filter((item) => item.line !== row.line));
                  }}><Trash2 size={16} /></button>
                </div>
                <div className="import-row-fields">
                  <label>Tiếng Anh<input aria-label={`Tiếng Anh dòng ${row.line}`} lang="en" value={row.english} onChange={(e) => editRow(row.line, "english", e.target.value)} /></label>
                  <label>Nghĩa tiếng Việt<textarea aria-label={`Nghĩa tiếng Việt dòng ${row.line}`} rows={1} value={row.vietnamese} onChange={(e) => editRow(row.line, "vietnamese", e.target.value)} /></label>
                </div>
                <label>Câu ví dụ <span className="optional">(tùy chọn)</span><textarea lang="en" rows={1} value={row.example} onChange={(e) => editRow(row.line, "example", e.target.value)} /></label>
                {issue && <p className="import-row-error">{issue}</p>}
              </li>;
            })}
          </ol>
        </>}
      </fieldset>
      {(submitError || error) && <p className="form-error" role="alert">{submitError || error}</p>}
      <div className="dialog-actions">
        <button className="button secondary" type="button" onClick={onClose} disabled={busy}>Hủy</button>
        <button className="button primary" disabled={busy || reading || !rows.length}>{busy ? "Đang nhập…" : "Tạo bộ thẻ từ tệp"}</button>
      </div>
    </form>
  </EditorDialog>;
}
