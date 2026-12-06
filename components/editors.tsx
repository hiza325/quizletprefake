"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Bell, Clock3, Mail, X } from "lucide-react";
import { themes, type Card, type CardInput, type Deck, type DeckInput, type Theme, type Settings } from "@/lib/study";
import { themeLabels } from "./dashboard";

export function EditorDialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className={wide ? "dialog dialog-wide" : "dialog"} aria-labelledby="dialog-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
    <div className="dialog-heading"><h2 id="dialog-title">{title}</h2><button type="button" onClick={onClose} className="icon-button" aria-label="Đóng"><X size={21} /></button></div>
    {children}
  </dialog>;
}

type EditorProps<T> = { busy: boolean; onClose: () => void; onSave: (value: T) => void; error: string };

function textField(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

export function DeckEditor({ deck, busy, onClose, onSave, error }: EditorProps<DeckInput> & { deck?: Deck }) {
  const [theme, setTheme] = useState<Theme>(deck?.theme ?? "violet");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSave({ title: textField(form, "title"), description: textField(form, "description"), theme });
  };
  return <EditorDialog title={deck ? "Sửa bộ thẻ" : "Tạo bộ thẻ"} onClose={onClose}>
    <form className="editor-form" onSubmit={submit}>
      <label>Tên bộ thẻ<input name="title" placeholder="Ví dụ: Tiếng Anh du lịch" maxLength={80} defaultValue={deck?.title} required /></label>
      <label>Mô tả <span className="optional">(tùy chọn)</span><textarea name="description" rows={3} maxLength={220} defaultValue={deck?.description} /></label>
      <fieldset><legend>Màu bộ thẻ</legend><div className="swatches">{themes.map((color) =>
        <button key={color} type="button" className={`swatch theme-${color}`} aria-label={themeLabels[color]} aria-pressed={theme === color} onClick={() => setTheme(color)} />,
      )}</div></fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="button secondary" type="button" onClick={onClose}>Hủy</button>
        <button className="button primary" disabled={busy}>{busy ? "Đang lưu…" : deck ? "Lưu thay đổi" : "Tạo bộ thẻ"}</button></div>
    </form>
  </EditorDialog>;
}

export function CardEditor({ card, busy, onClose, onSave, error }: EditorProps<CardInput> & { card?: Card }) {
  return <EditorDialog title={card ? "Sửa thẻ từ" : "Thêm thẻ từ"} onClose={onClose}>
    <form className="editor-form" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      onSave({ english: textField(form, "english"), vietnamese: textField(form, "vietnamese"), example: textField(form, "example") });
    }}>
      <label>Tiếng Anh<input name="english" lang="en" maxLength={150} defaultValue={card?.english} required /></label>
      <label>Nghĩa tiếng Việt<textarea name="vietnamese" rows={2} maxLength={250} defaultValue={card?.vietnamese} required /></label>
      <label>Câu ví dụ <span className="optional">(tùy chọn)</span><textarea name="example" lang="en" rows={3} maxLength={500} defaultValue={card?.example} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="button secondary" type="button" onClick={onClose}>Hủy</button>
        <button className="button primary" disabled={busy}>{busy ? "Đang lưu…" : card ? "Lưu thay đổi" : "Thêm thẻ"}</button></div>
    </form>
  </EditorDialog>;
}

export function SettingsView({ settings, email, onSave, busy, feedback }: {
  settings: Settings; email: string | null; busy: boolean; onSave: (settings: Settings) => void; feedback: string;
}) {
  const [enabled, setEnabled] = useState(settings.enabled);
  const [hour, setHour] = useState(settings.send_at.slice(0, 5));
  return <>
    <div className="page-intro"><div><h1>Cài đặt</h1><p>Chọn cách Wordroom nhắc bạn ôn từ vựng.</p></div></div>
    <form className="surface settings-card" onSubmit={(e) => { e.preventDefault(); onSave({ enabled, send_at: hour }); }}>
      <header><span className="stat-icon theme-violet"><Bell size={22} /></span><div><h2>Nhắc ôn qua email</h2><p>Một email mỗi ngày khi còn thẻ đến hạn.</p></div></header>
      {email === null && <p className="settings-note">Bản dùng thử lưu trên trình duyệt và chưa gửi email. Đăng nhập Wordroom đã kết nối Supabase để bật nhắc ôn.</p>}
      <fieldset disabled={email === null || busy} className="settings-fields">
        <label className="setting-row">
          <span><strong>Bật nhắc ôn</strong><small>Gửi khi có thẻ chưa ôn</small></span>
          <input type="checkbox" role="switch" className="switch" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        </label>
        <label className="setting-row"><span><strong><Clock3 size={17} /> Giờ nhắc</strong><small>Giờ Việt Nam (UTC+7)</small></span>
          <input type="time" aria-label="Giờ nhắc" required step={60} value={hour} onChange={(e) => setHour(e.target.value)} /></label>
      </fieldset>
      {email && <div className="setting-row"><span><strong><Mail size={17} /> Địa chỉ nhận</strong><small>{email}</small></span></div>}
      <div className="settings-footer"><button className="button primary" disabled={email === null || busy}>{busy ? "Đang lưu…" : "Lưu cài đặt"}</button>
        {feedback && <span role="status">{feedback}</span>}</div>
    </form>
  </>;
}
