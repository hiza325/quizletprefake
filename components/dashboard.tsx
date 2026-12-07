"use client";

import { useState } from "react";
import {
  ArrowRight, BookOpen, BriefcaseBusiness, Check, Clock3, FileUp,
  Layers3, MessageCircle, Plane, Play, Plus, Search, Sparkles, Trash2,
} from "lucide-react";
import { dateLabel, type Deck, type Snapshot } from "@/lib/study";
import { FlashcardArt } from "./branding";
import { StreakCard } from "./streak-card";

export const themeLabels = { violet: "Tím", peach: "Cam", mint: "Xanh lá", blue: "Xanh dương" };
const deckIcons = { violet: MessageCircle, peach: Plane, mint: BriefcaseBusiness, blue: BookOpen };

export function DeckIcon({ theme }: { theme: Deck["theme"] }) {
  const Icon = deckIcons[theme];
  return <span className={`deck-icon theme-${theme}`}><Icon size={22} strokeWidth={1.9} /></span>;
}

export function Dashboard({
  data, library, onReview, onDeck, onDelete, onNew, onImport, onLibrary,
}: {
  data: Snapshot; library: boolean; onReview: () => void; onDeck: (id: string) => void;
  onDelete: (deck: Deck) => void; onNew: () => void; onImport: () => void; onLibrary: () => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "due">("all");
  const dueCount = data.cards.filter((card) => card.due_on <= data.today).length;
  const counts = new Map<string, { all: number; due: number }>();
  for (const card of data.cards) {
    const count = counts.get(card.deck_id) ?? { all: 0, due: 0 };
    count.all++;
    if (card.due_on <= data.today) count.due++;
    counts.set(card.deck_id, count);
  }
  const query = search.trim().toLocaleLowerCase("vi");
  const shown = data.decks.filter((deck) =>
    (filter === "all" || Boolean(counts.get(deck.id)?.due)) &&
    (!query || `${deck.title} ${deck.description}`.toLocaleLowerCase("vi").includes(query)),
  );
  const deckActions = <div className="deck-page-actions">
    <button className="button secondary page-action" onClick={onImport}><FileUp size={17} /> Nhập từ tệp</button>
    <button className="button primary page-action" onClick={onNew}><Plus size={19} /> Tạo bộ thẻ</button>
  </div>;

  return <>
    {!library ? <>
      <div className="page-intro">
        <div><p className="date-line"><span />{dateLabel(data.today)}</p><h1>Tổng quan</h1>
          <p>Học từ mới hôm nay, nhớ lâu hơn mỗi ngày.</p></div>
        {deckActions}
      </div>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <span className="hero-tag"><Sparkles size={15} /> Lịch ôn hôm nay</span>
          <h2 id="hero-title">{dueCount ? <>{dueCount} thẻ đang chờ bạn</> : "Bạn đã ôn hết thẻ"}</h2>
          <p>{dueCount ? "Ôn lại những từ đến hạn để ghi nhớ lâu hơn." : "Bạn có thể luyện thêm hoặc tạo bộ thẻ mới."}</p>
          <button className="button hero-button" onClick={dueCount ? onReview : onLibrary}>{dueCount ? <><Play size={16} fill="currentColor" /> Ôn hôm nay</> : <><Layers3 size={17} /> Xem bộ thẻ</>}</button>
        </div>
        <FlashcardArt />
      </section>
      <section className="stats" aria-label="Tiến độ học">
        <div className="stat"><span className="stat-icon theme-violet"><Layers3 size={20} /></span><div><span>Tổng số thẻ</span><strong>{data.cards.length}</strong></div></div>
        <div className="stat"><span className="stat-icon theme-peach"><Clock3 size={20} /></span><div><span>Đến hạn ôn</span><strong>{dueCount}</strong></div></div>
        <div className="stat"><span className="stat-icon theme-mint"><Check size={22} /></span><div><span>Đã ôn hôm nay</span><strong>{data.reviewed}</strong></div></div>
      </section>
      {data.streak && <StreakCard streak={data.streak} today={data.today} />}
    </> : <div className="page-intro">
      <div><h1>Bộ thẻ của tôi</h1><p>Tạo và sắp xếp từ vựng theo chủ đề bạn đang học.</p></div>
      {deckActions}
    </div>}

    <section className="library-section" aria-labelledby={library ? undefined : "deck-heading"} aria-label={library ? "Danh sách bộ thẻ" : undefined}>
      {!library && <div className="section-heading"><div><h2 id="deck-heading">Bộ thẻ của tôi</h2><p>Chọn một bộ để học hoặc chỉnh sửa thẻ.</p></div>
        <button className="text-link view-all" onClick={onLibrary}>Xem tất cả <ArrowRight size={16} /></button></div>}
      {(library || data.decks.length > 0) && <div className="library-tools">
        <div className="segmented" aria-label="Lọc bộ thẻ">
          <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Tất cả <span>{data.decks.length}</span></button>
          <button aria-pressed={filter === "due"} onClick={() => setFilter("due")}>Đến hạn</button>
        </div>
        <label className="search"><Search size={17} /><input type="search" placeholder="Tìm bộ thẻ…" aria-label="Tìm bộ thẻ" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      </div>}
      {shown.length ? <div className="deck-grid">
        {shown.map((deck) => {
          const count = counts.get(deck.id) ?? { all: 0, due: 0 };
          return <div key={deck.id} className="deck-tile-wrap">
            <button type="button" className="deck-tile" onClick={() => onDeck(deck.id)}>
              <span className="deck-tile-top"><DeckIcon theme={deck.theme} /></span>
              <strong>{deck.title}</strong>
              <span className="deck-description">{deck.description || "Bộ từ vựng cá nhân"}</span>
              <span className="deck-meta"><span><Layers3 size={14} /> {count.all} thẻ</span>
                {count.due > 0 && <span className="due-badge">{count.due} đến hạn</span>}</span>
            </button>
            <button type="button" className="icon-button delete-button deck-tile-delete" aria-label={`Xóa bộ thẻ ${deck.title}`}
              title="Xóa bộ thẻ" onClick={() => onDelete(deck)}><Trash2 size={18} /></button>
          </div>;
        })}
      </div> : <div className="empty surface"><span className="stat-icon theme-violet"><Layers3 size={22} /></span>
        <h3>{data.decks.length ? "Không tìm thấy bộ thẻ" : "Bạn chưa có bộ thẻ nào"}</h3>
        <p>{data.decks.length ? "Hãy đổi từ khóa hoặc bộ lọc." : "Tạo bộ thẻ đầu tiên để bắt đầu học."}</p>
        {!data.decks.length && <button className="button primary" onClick={onNew}><Plus size={17} /> Tạo bộ thẻ</button>}
      </div>}
    </section>
  </>;
}
