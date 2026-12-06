"use client";

import { useId, useState } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Keyboard, Layers3, RotateCcw, Sparkles } from "lucide-react";
import { shortDate, type Card, type Grade } from "@/lib/study";
import { FillBlankCard } from "./fill-blank-card";

export function StudySession({
  cards, deckTitle, practice, today, onExit, onGrade,
}: {
  cards: Card[]; deckTitle?: string; practice: boolean; today: string;
  onExit: () => void; onGrade: (card: Card, grade: Grade) => Promise<boolean>;
}) {
  const faceId = useId();
  const [queue, setQueue] = useState(() => cards.filter((card) => practice || card.due_on <= today).map((card) => card.id));
  const [position, setPosition] = useState(0);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [answeredId, setAnsweredId] = useState<string | null>(null);
  const [mode, setMode] = useState<"flip" | "fill">("flip");
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(0);
  const eligibleCards = new Map(cards.filter((card) => practice || card.due_on <= today).map((card) => [card.id, card]));
  const activeIndex = queue.findIndex((id, index) => index >= position && eligibleCards.has(id));
  const card = eligibleCards.get(queue[activeIndex]);
  const flipped = Boolean(card && revealedId === card.id);
  const answerReady = mode === "fill" ? Boolean(card && answeredId === card.id) : flipped;
  const title = practice ? "Luyện cả bộ" : "Ôn hôm nay";

  function resetAnswer() {
    setRevealedId(null);
    setAnsweredId(null);
  }

  function navigate(index: number) {
    setPosition(Math.max(0, Math.min(index, queue.length)));
    resetAnswer();
  }

  return <section className="study-page">
    <button className="text-link back-link" onClick={onExit}><ArrowLeft size={17} /> Quay lại</button>
    <div className="page-intro"><div><h1>{title}</h1><p>{deckTitle || "Tất cả bộ thẻ"}</p></div></div>
    {card ? <>
      <div className="segmented study-mode" role="group" aria-label="Cách ôn">
        <button type="button" aria-pressed={mode === "flip"} disabled={saving}
          onClick={() => { if (mode !== "flip") { resetAnswer(); setMode("flip"); } }}>
          <Layers3 size={17} /> Lật thẻ
        </button>
        <button type="button" aria-pressed={mode === "fill"} disabled={saving}
          onClick={() => { if (mode !== "fill") { resetAnswer(); setMode("fill"); } }}>
          <Keyboard size={17} /> Điền từ
        </button>
      </div>
      <div className="study-progress">
        <span>Thẻ {activeIndex + 1} / {queue.length}</span>
        <progress max={queue.length} value={activeIndex + 1} aria-label="Tiến độ phiên học" />
      </div>
      {mode === "fill" ? <FillBlankCard key={card.id} card={card} onAnswered={() => setAnsweredId(card.id)} />
      : <button key={card.id} type="button" className={`study-flashcard ${flipped ? "is-flipped" : ""}`}
        onClick={() => setRevealedId(flipped ? null : card.id)} disabled={saving}
        aria-label={flipped ? "Xem mặt tiếng Anh" : "Lật thẻ xem nghĩa"}
        aria-describedby={flipped ? `${faceId}-vi${card.example ? ` ${faceId}-example` : ""}` : `${faceId}-en`}>
        <span className="study-flashcard-inner">
          <span className="study-flashcard-face" aria-hidden={flipped}>
            <span className="study-language">Tiếng Anh</span>
            <strong id={`${faceId}-en`} lang="en">{card.english}</strong>
            <span className="flip-hint"><RotateCcw size={16} /> Bấm để xem nghĩa</span>
          </span>
          <span className="study-flashcard-face study-flashcard-back" aria-hidden={!flipped}>
            <span className="study-language">Tiếng Việt</span>
            <strong id={`${faceId}-vi`} lang="vi">{card.vietnamese}</strong>
            {card.example && <span id={`${faceId}-example`} className="study-example" lang="en">{card.example}</span>}
            <span className="flip-hint"><RotateCcw size={16} /> Lật về mặt trước</span>
          </span>
        </span>
      </button>}
      {practice ? <div className="practice-actions">
        <button className="button secondary" disabled={activeIndex === 0} onClick={() => navigate(activeIndex - 1)}><ChevronLeft size={17} /> Thẻ trước</button>
        <button className="button primary" onClick={() => navigate(activeIndex + 1)}>{activeIndex === queue.length - 1 ? "Kết thúc" : "Thẻ tiếp theo"}<ChevronRight size={17} /></button>
      </div> : answerReady ? <div className="grade-actions" aria-label="Mức độ ghi nhớ">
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
      </div> : <p className="study-help">{mode === "fill" ? "Kiểm tra hoặc xem đáp án rồi chọn mức độ nhớ." : "Lật thẻ để xem đáp án rồi chọn mức độ nhớ."}</p>}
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
