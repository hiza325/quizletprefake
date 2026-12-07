"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, Bell, BookOpen, CircleHelp, Clock3, LayoutGrid, Layers3, LogOut,
  Menu, Pencil, Play, Plus, RotateCcw, Settings as SettingsIcon, Sparkles, Trash2, X,
} from "lucide-react";
import { signOut } from "@/app/actions";
import { browserClient } from "@/lib/supabase";
import { localDay, nextReview, summarizeStudyDays, type Card, type CardInput, type Deck, type DeckInput, type Grade, type Settings, type Snapshot } from "@/lib/study";
import { Brand } from "./branding";
import { Dashboard, DeckIcon } from "./dashboard";
import { CardEditor, DeckEditor, EditorDialog, SettingsView } from "./editors";
import { ImportEditor } from "./import-editor";
import { CardDue, StudySession } from "./study-session";

const demoStorage = "wordroom-v1";
type DialogState =
  | { kind: "deck"; deck?: Deck }
  | { kind: "import" }
  | { kind: "card"; deckId: string; card?: Card }
  | { kind: "delete"; id: string; name: string; target: "deck" | "card" };

type Navigation = { page: string; deckId: string };
const navigation = [
  { id: "", label: "Tổng quan", icon: LayoutGrid },
  { id: "library", label: "Bộ thẻ của tôi", icon: Layers3 },
  { id: "review", label: "Ôn hôm nay", icon: RotateCcw },
  { id: "settings", label: "Cài đặt", icon: SettingsIcon },
];

function readNavigation() {
  const params = new URLSearchParams(window.location.search);
  return { page: params.get("view") ?? "", deckId: params.get("deck") ?? "" };
}

function readDemo(initial: Snapshot): Snapshot {
  try {
    const item = window.localStorage.getItem(demoStorage);
    const saved = item ? JSON.parse(item) as Snapshot : initial;
    if (!Array.isArray(saved.decks) || !Array.isArray(saved.cards)) return initial;
    const today = localDay();
    const studyDays = saved.studyDays ?? (saved.reviewed > 0 ? [saved.today] : []);
    return { ...initial, decks: saved.decks, cards: saved.cards, today, reviewed: saved.today === today ? saved.reviewed : 0,
      studyDays, streak: summarizeStudyDays(studyDays, today) };
  } catch {
    return initial;
  }
}

const loadError = "Chưa tải được dữ liệu mới. Hãy thử tải lại trang.";
const saveError = "Chưa lưu được thay đổi. Hãy kiểm tra kết nối và thử lại.";

export function StudyApp({
  initial, initialView, initialDeck, email, userId, accountAvailable,
}: {
  initial: Snapshot; initialView?: string; initialDeck?: string; email: string | null; userId?: string; accountAvailable: boolean;
}) {
  const demo = email === null;
  const [db] = useState(() => demo ? null : browserClient());
  const [data, setData] = useState(initial);
  const [view, setView] = useState<Navigation>({ page: initialView ?? "", deckId: initialDeck ?? "" });
  const [ready, setReady] = useState(!demo);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const lock = useRef(false);
  const dataRef = useRef(data);
  const todayCount = data.cards.filter((card) => card.due_on <= data.today).length;
  const selected = data.decks.find((deck) => deck.id === view.deckId);
  const activePage = view.page === "deck" || view.page === "practice" ? "library" : view.page;

  function replaceData(snapshot: Snapshot) {
    dataRef.current = snapshot;
    setData(snapshot);
  }

  async function refresh() {
    if (!db) return;
    const { data: snapshot, error: issue } = await db.rpc("study_snapshot");
    if (issue || !snapshot) throw new Error(loadError);
    replaceData(snapshot as Snapshot);
  }

  useEffect(() => {
    if (demo) {
      replaceData(readDemo(initial));
      setReady(true);
    }
    const onHistory = () => {
      setView(readNavigation());
      setDialog(null);
      setError("");
      setFeedback("");
    };
    window.addEventListener("popstate", onHistory);
    return () => window.removeEventListener("popstate", onHistory);
  }, [demo, initial]);

  useEffect(() => {
    const onFocus = () => {
      if (lock.current) return;
      if (demo) {
        replaceData(readDemo(dataRef.current));
      } else if (db) {
        void db.rpc("study_snapshot").then(({ data: snapshot, error: issue }) => {
          if (!issue && snapshot && !lock.current) replaceData(snapshot as Snapshot);
        });
      }
    };
    window.addEventListener("focus", onFocus);
    const dayCheck = window.setInterval(() => {
      if (localDay() !== dataRef.current.today) onFocus();
    }, 60_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(dayCheck);
    };
  }, [db, demo]);

  function navigate(page: string, deckId = "") {
    const url = new URL("/", window.location.href);
    if (page) url.searchParams.set("view", page);
    if (deckId) url.searchParams.set("deck", deckId);
    if (demo && accountAvailable) url.searchParams.set("demo", "1");
    window.history.pushState(null, "", url);
    setView({ page, deckId });
    setMobileNav(false);
    setError("");
    setFeedback("");
    window.scrollTo({ top: 0 });
  }

  function openDialog(state: DialogState) {
    setError("");
    setFeedback("");
    setDialog(state);
  }

  function saveDemo(next: Snapshot) {
    const studyDays = next.studyDays ?? [];
    const snapshot = { ...next, studyDays, streak: summarizeStudyDays(studyDays, next.today) };
    window.localStorage.setItem(demoStorage, JSON.stringify(snapshot));
    replaceData(snapshot);
  }

  async function mutate(request: () => Promise<void>, success?: () => void) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await request();
      success?.();
      return true;
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : saveError);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function refreshAfterSave() {
    try { await refresh(); } catch { setFeedback(loadError); }
  }

  function saveDeck(input: DeckInput, id?: string) {
    if (!input.title) { setError("Hãy nhập tên bộ thẻ."); return; }
    void mutate(async () => {
      if (db) {
        const { error: issue } = await (id ? db.from("decks").update(input).eq("id", id) : db.from("decks").insert(input));
        if (issue) throw new Error(saveError);
      } else {
        const decks = id ? dataRef.current.decks.map((deck) => deck.id === id ? { ...deck, ...input } : deck)
          : [...dataRef.current.decks, { ...input, id: crypto.randomUUID() }];
        saveDemo({ ...dataRef.current, decks });
      }
      setDialog(null);
      await refreshAfterSave();
    });
  }

  function saveCard(input: CardInput, deckId: string, id?: string) {
    if (!input.english || !input.vietnamese) { setError("Hãy nhập từ tiếng Anh và nghĩa tiếng Việt."); return; }
    void mutate(async () => {
      if (db) {
        const { error: issue } = await (id ? db.from("cards").update(input).eq("id", id) : db.from("cards").insert({ ...input, deck_id: deckId }));
        if (issue) throw new Error(saveError);
      } else {
        const cards = id ? dataRef.current.cards.map((card) => card.id === id ? { ...card, ...input } : card)
          : [...dataRef.current.cards, { ...input, id: crypto.randomUUID(), deck_id: deckId, due_on: localDay(), stage: 0, version: 0 }];
        saveDemo({ ...dataRef.current, cards });
      }
      setDialog(null);
      await refreshAfterSave();
    });
  }

  function importDeck(id: string, title: string, cards: CardInput[]) {
    void mutate(async () => {
      if (db) {
        const { error: issue } = await db.rpc("import_vocabulary", {
          deck_uuid: id, deck_title: title, vocabulary: cards,
        });
        if (issue) throw new Error(saveError);
      } else {
        const current = dataRef.current;
        const today = localDay();
        saveDemo({
          ...current,
          today,
          reviewed: today === current.today ? current.reviewed : 0,
          decks: [...current.decks, { id, title, description: "", theme: "violet" }],
          cards: [...current.cards, ...cards.map((card) => ({
            ...card, id: crypto.randomUUID(), deck_id: id, due_on: today, stage: 0, version: 0,
          }))],
        });
      }
      setDialog(null);
      navigate("deck", id);
      await refreshAfterSave();
    });
  }

  function confirmDeckDeletion(deck: Deck) {
    openDialog({ kind: "delete", id: deck.id, name: deck.title, target: "deck" });
  }

  function deleteItem(state: Extract<DialogState, { kind: "delete" }>) {
    void mutate(async () => {
      const { id, target } = state;
      if (db) {
        const { error: issue } = await db.from(target === "deck" ? "decks" : "cards").delete().eq("id", id);
        if (issue) throw new Error(saveError);
      } else {
        const current = dataRef.current;
        saveDemo({ ...current, decks: target === "deck" ? current.decks.filter((deck) => deck.id !== id) : current.decks,
          cards: current.cards.filter((card) => target === "deck" ? card.deck_id !== id : card.id !== id) });
      }
      setDialog(null);
      if (target === "deck") {
        if (view.page === "deck" && view.deckId === id) navigate("library");
        setFeedback("Đã xóa bộ thẻ.");
      }
      await refreshAfterSave();
    });
  }

  function saveSettings(settings: Settings) {
    if (!db || !userId) return;
    void mutate(async () => {
      const { error: issue } = await db.from("reminder_settings").upsert({ user_id: userId, ...settings });
      if (issue) throw new Error(saveError);
      replaceData({ ...dataRef.current, settings });
      setFeedback("Đã lưu cài đặt.");
    });
  }

  async function gradeCard(card: Card, grade: Grade) {
    let applied = false;
    const finished = await mutate(async () => {
      if (db) {
        const { data: result, error: issue } = await db.rpc("grade_card", {
          card_uuid: card.id, expected_version: card.version, grade,
        });
        if (issue) throw new Error(saveError);
        applied = result === true;
        await refreshAfterSave();
        if (!applied) setFeedback("Lịch của thẻ này đã thay đổi. Dữ liệu ôn đã được làm mới.");
      } else {
        const current = dataRef.current;
        const today = localDay();
        const reviewed = current.today === today ? current.reviewed : 0;
        const studyDays = [...new Set([...(current.studyDays ?? []), today])];
        saveDemo({ ...current, today, reviewed: reviewed + 1, studyDays,
          cards: current.cards.map((item) => item.id === card.id
            ? { ...item, ...nextReview(item.stage, grade, today), version: item.version + 1 } : item) });
        applied = true;
      }
    });
    return finished && applied;
  }

  const actionProps = { busy, error, onClose: () => { if (!lock.current) { setDialog(null); setError(""); } } };
  const studyCards = view.deckId ? data.cards.filter((card) => card.deck_id === view.deckId) : data.cards;
  const isStudy = view.page === "review" || view.page === "practice";

  return <div className="app-shell">
    <header className="mobile-header"><button className="brand-button" onClick={() => navigate("")}><Brand /></button>
      <button className="icon-button" aria-label={mobileNav ? "Đóng trình đơn" : "Mở trình đơn"} aria-expanded={mobileNav} onClick={() => setMobileNav(!mobileNav)}>{mobileNav ? <X size={23} /> : <Menu size={23} />}</button></header>
    {mobileNav && <button className="mobile-backdrop" aria-label="Đóng trình đơn" onClick={() => setMobileNav(false)} />}
    <aside className={`sidebar ${mobileNav ? "mobile-open" : ""}`}>
      <button className="brand-button sidebar-brand" onClick={() => navigate("")}><Brand /></button>
      <nav aria-label="Điều hướng chính">
        <p className="nav-label">GÓC HỌC TẬP</p>
        {navigation.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${id === activePage ? "active" : ""}`} aria-current={id === activePage ? "page" : undefined} onClick={() => navigate(id)}>
          <Icon size={19} strokeWidth={1.9} /><span>{label}</span>{id === "review" && todayCount > 0 && <span className="nav-count">{todayCount}</span>}
        </button>)}
      </nav>
      <div className="sidebar-bottom">
        <button className="sidebar-tip" onClick={() => navigate("settings")}><span className="tip-icon"><Bell size={16} /></span>
          <span><strong>Nhắc ôn qua email</strong><small>{demo ? "Xem cách hoạt động" : data.settings.enabled ? `Đã bật · ${data.settings.send_at.slice(0, 5)}` : "Chưa bật nhắc ôn"}</small></span></button>
        <div className="profile"><span className="avatar">{email ? email[0].toUpperCase() : <Sparkles size={17} />}</span>
          <span className="profile-text"><strong>{demo ? "Bản dùng thử" : "Tài khoản của tôi"}</strong><small>{email || "Lưu trong trình duyệt"}</small></span>
          {!demo && <form action={signOut}><button className="icon-button signout" aria-label="Đăng xuất"><LogOut size={17} /></button></form>}
          {demo && accountAvailable && <Link href="/" className="icon-button" aria-label="Đi đến đăng nhập"><LogOut size={17} /></Link>}
        </div>
      </div>
    </aside>

    <main className="main-content" id="main">
      {view.page === "settings" ? <SettingsView settings={data.settings} email={email} onSave={saveSettings} busy={busy} feedback={feedback} />
        : isStudy && !ready ? <p role="status">Đang tải phiên học…</p>
        : isStudy ? <StudySession key={`${view.page}-${view.deckId}-${view.page === "review" ? data.today : ""}`} cards={studyCards} deckTitle={selected?.title} practice={view.page === "practice"} today={data.today}
          onExit={() => navigate(view.deckId ? "deck" : "", view.deckId)} onGrade={gradeCard} />
        : view.page === "deck" && selected ? <>
          <button className="text-link back-link" onClick={() => navigate("library")}><ArrowLeft size={17} /> Bộ thẻ của tôi</button>
          <div className="page-intro detail-intro">
            <div><DeckIcon theme={selected.theme} /><h1>{selected.title}</h1><p>{selected.description || "Bộ từ vựng Anh–Việt"}</p></div>
            <div className="detail-edit"><button className="button secondary" onClick={() => openDialog({ kind: "deck", deck: selected })}><Pencil size={16} /> Sửa bộ thẻ</button>
              <button className="button secondary delete-button" onClick={() => confirmDeckDeletion(selected)}><Trash2 size={17} /> Xóa bộ thẻ</button></div>
          </div>
          <div className="detail-actions">
            <button className="button primary" disabled={!studyCards.some((card) => card.due_on <= data.today)} onClick={() => navigate("review", selected.id)}><Clock3 size={17} /> Ôn thẻ đến hạn</button>
            <button className="button secondary" disabled={!studyCards.length} onClick={() => navigate("practice", selected.id)}><Play size={17} /> Luyện cả bộ</button>
          </div>
          <div className="section-heading card-heading"><div><h2>Từ vựng</h2><p>{studyCards.length} thẻ</p></div>
            <button className="button primary" onClick={() => openDialog({ kind: "card", deckId: selected.id })}><Plus size={17} /> Thêm thẻ</button></div>
          {studyCards.length ? <ul className="card-list">{studyCards.map((card) => <li className="surface vocabulary-card" key={card.id}>
            <div><strong lang="en">{card.english}</strong><p>{card.vietnamese}</p>{card.example && <small lang="en">{card.example}</small>}</div>
            <div className="card-row-actions"><CardDue card={card} today={data.today} />
              <button className="icon-button" aria-label={`Sửa thẻ ${card.english}`} onClick={() => openDialog({ kind: "card", deckId: selected.id, card })}><Pencil size={16} /></button>
              <button className="icon-button delete-button" aria-label={`Xóa thẻ ${card.english}`} onClick={() => openDialog({ kind: "delete", id: card.id, name: card.english, target: "card" })}><Trash2 size={17} /></button>
            </div>
          </li>)}</ul> : <div className="empty surface"><span className="stat-icon theme-violet"><BookOpen size={22} /></span><h3>Bộ này chưa có thẻ</h3><p>Thêm từ hoặc cụm từ tiếng Anh đầu tiên của bạn.</p></div>}
        </> : view.page === "deck" ? <div className="empty surface"><CircleHelp size={25} /><h2>Không tìm thấy bộ thẻ</h2><button className="button primary" onClick={() => navigate("library")}>Xem bộ thẻ của tôi</button></div>
        : <Dashboard key={view.page} data={data} library={view.page === "library"} onLibrary={() => navigate("library")}
          onReview={() => navigate("review")} onDeck={(id) => navigate("deck", id)} onDelete={confirmDeckDeletion}
          onNew={() => openDialog({ kind: "deck" })} onImport={() => openDialog({ kind: "import" })} />}
      {!dialog && (error || (feedback && view.page !== "settings")) && <p className={`feedback ${error ? "is-error" : ""}`} role={error ? "alert" : "status"}>{error || feedback}</p>}
      <footer className="app-footer"><span>Wordroom · Góc học từ vựng</span><span>Giờ Việt Nam · UTC+7</span></footer>
    </main>

    {dialog?.kind === "deck" && <DeckEditor {...actionProps} deck={dialog.deck} onSave={(input) => saveDeck(input, dialog.deck?.id)} />}
    {dialog?.kind === "import" && <ImportEditor {...actionProps} onSave={importDeck} />}
    {dialog?.kind === "card" && <CardEditor {...actionProps} card={dialog.card} onSave={(input) => saveCard(input, dialog.deckId, dialog.card?.id)} />}
    {dialog?.kind === "delete" && <EditorDialog title={dialog.target === "deck" ? "Xóa bộ thẻ?" : "Xóa thẻ từ?"} onClose={actionProps.onClose}>
      <p className="delete-copy">{dialog.target === "deck" ? <>Bộ <strong>{dialog.name}</strong>, tất cả thẻ và tiến độ ôn trong bộ sẽ bị xóa vĩnh viễn.</> : <>Bạn sẽ xóa <strong>{dialog.name}</strong>.</>}</p>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="dialog-actions"><button className="button secondary" autoFocus disabled={busy} onClick={actionProps.onClose}>Hủy</button>
        <button className="button danger" disabled={busy} onClick={() => deleteItem(dialog)}>{busy ? "Đang xóa…" : dialog.target === "deck" ? "Xóa bộ thẻ" : "Xóa"}</button></div>
    </EditorDialog>}
  </div>;
}
