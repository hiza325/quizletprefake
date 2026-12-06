"use client";

import { useState } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, RotateCcw, Sparkles } from "lucide-react";
import { shortDate, type Card, type Grade } from "@/lib/study";

export function StudySession({
  cards, deckTitle, practice, today, onExit, onGrade,
}: {
  cards: Card[]; deckTitle?: string; practice: boolean; today: string;
  onExit: () => void; onGrade: (card: Card, grade: Grade) => Promise<boolean>;
}) {
  const [queue, setQueue] = useState(() => cards.filter((card) => practice || card.due_on <= today).map((card) => card.id));
  const [position, setPosition] = useState(0);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(0);
  const eligibleCards = new Map(cards.filter((card) => practice || card.due_on <= today).map((card) => [card.id, card]));
  const activeIndex = queue.findIndex((id, index) => index >= position && eligibleCards.has(id));
  const card = eligibleCards.get(queue[activeIndex]);
  const flipped = Boolean(card && revealedId === card.id);
  const title = practice ? "Luyện cả bộ" : "Ôn hôm nay";

  function navigate(index: number) {
    setPosition(Math.max(0, Math.min(index, queue.length)));
    setRevealedId(null);
  }

  return <section className="study-page">
    <button className="text-link back-link" onClick={onExit}><ArrowLeft size={17} /> Quay lại</button>
    <div className="page-intro"><div><h1>{title}</h1><p>{deckTitle || "Tất cả bộ thẻ"}</p></div></div>
    {card ? <>
      <div className="study-progress">
        <span>Thẻ {activeIndex + 1} / {queue.length}</span>
        <progress max={queue.length} value={activeIndex + 1} aria-label="Tiến độ phiên học" />
      </div>
      <button className={`study-flashcard ${flipped ? "is-flipped" : ""}`} onClick={() => setRevealedId(flipped ? null : card.id)} disabled={saving} aria-label={flipped ? "Xem mặt tiếng Anh" : "Lật thẻ xem nghĩa"}>
        <span className="study-language">{flipped ? "Tiếng Việt" : "Tiếng Anh"}</span>
        <strong lang={flipped ? "vi" : "en"}>{flipped ? card.vietnamese : card.english}</strong>
        {flipped && card.example && <span className="study-example" lang="en">{card.example}</span>}
        <span className="flip-hint"><RotateCcw size={16} /> {flipped ? "Lật về mặt trước" : "Bấm để xem nghĩa"}</span>
      </button>
      {practice ? <div className="practice-actions">
        <button className="button secondary" disabled={activeIndex === 0} onClick={() => navigate(activeIndex - 1)}><ChevronLeft size={17} /> Thẻ trước</button>
        <button className="button primary" onClick={() => navigate(activeIndex + 1)}>{activeIndex === queue.length - 1 ? "Kết thúc" : "Thẻ tiếp theo"}<ChevronRight size={17} /></button>
      </div> : flipped ? <div className="grade-actions" aria-label="Mức độ ghi nhớ">
        {([
          ["forgot", "Quên", "peach"], ["hard", "Khó", "violet"], ["remembered", "Nhớ", "mint"],
        ] as const).map(([grade, label, theme]) => <button key={grade} className={`button rating theme-${theme}`} disabled={saving} onClick={async () => {
          setSaving(true);
          try {
            if (await onGrade(card, grade)) {
              setCompleted((value) => value + 1);
              navigate(activeIndex + 1);
            }
          } finally {
            setSaving(false);
          }
        }}>{label}</button>)}
      </div> : <p className="study-help">Lật thẻ để xem đáp án rồi chọn mức độ nhớ.</p>}
    </> : <div className="empty surface study-empty">
      <span className="stat-icon theme-mint">{completed ? <Check size={24} /> : <Sparkles size={24} />}</span>
      <h2>{practice ? queue.length ? "Đã luyện hết bộ thẻ" : "Bộ này chưa có thẻ" : completed ? "Bạn đã xong phiên ôn" : "Chưa có thẻ đến hạn"}</h2>
      <p>{practice ? (queue.length ? `Bạn đã xem ${queue.length} thẻ.` : "Thêm từ vựng vào bộ để bắt đầu.") :
        completed ? `Đã lưu lịch ôn cho ${completed} thẻ.` : "Các thẻ đến hạn sẽ xuất hiện tại đây."}</p>
      <div className="practice-actions"><button className="button primary" onClick={onExit}>Quay lại</button>
        {practice && queue.length > 0 && <button className="button secondary" onClick={() => { setQueue(cards.map((item) => item.id)); navigate(0); }}>Luyện lại</button>}</div>
    </div>}
  </section>;
}

export function CardDue({ card, today }: { card: Card; today: string }) {
  return card.due_on <= today ? <span className="due-badge">Đến hạn</span> : <span className="next-date">Ôn {shortDate(card.due_on)}</span>;
}
