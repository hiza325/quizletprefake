"use client";

import { Fragment, useState } from "react";
import { Check, CircleHelp, X } from "lucide-react";
import { blankExample, matchesAnswer } from "@/lib/fill-blank";
import type { Card } from "@/lib/study";

type Result = "correct" | "incorrect" | "revealed";

export function FillBlankCard({ card, onAnswered }: { card: Card; onAnswered: () => void }) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<Result>();
  const parts = blankExample(card.example, card.english);

  function finish(next: Result) {
    setResult(next);
    onAnswered();
  }

  return <form className="surface fill-card" onSubmit={(event) => {
    event.preventDefault();
    if (!result && answer.trim()) finish(matchesAnswer(answer, card.english) ? "correct" : "incorrect");
  }}>
    <p className="study-language">{parts ? "Điền từ tiếng Anh vào câu" : "Nhập từ tiếng Anh theo nghĩa gợi ý"}</p>
    {parts && <p className="fill-sentence" lang="en">{parts.map((part, index) => <Fragment key={index}>
      {index > 0 && <span className="fill-blank"><span aria-hidden="true">_____</span><span className="visually-hidden" lang="vi"> chỗ trống </span></span>}{part}
    </Fragment>)}</p>}
    <p className={parts ? "fill-hint" : "fill-sentence"}>{parts && <span>Gợi ý · </span>}{card.vietnamese}</p>
    <label className="fill-label">
      Đáp án tiếng Anh
      <input lang="en" value={answer} onChange={(event) => setAnswer(event.target.value)} maxLength={240}
        autoCapitalize="none" autoComplete="off" spellCheck={false} readOnly={Boolean(result)} />
    </label>
    {result ? <div className={`fill-result fill-${result}`} role="status">
      {result === "correct" ? <Check size={20} /> : result === "incorrect" ? <X size={20} /> : <CircleHelp size={20} />}
      <div><strong>{result === "correct" ? "Chính xác!" : result === "incorrect" ? "Chưa đúng" : "Đáp án"}</strong>
        <p lang="en">{card.english}</p>
        {card.example && <p className="study-example" lang="en">{card.example}</p>}</div>
    </div> : <div className="fill-actions">
      <button className="button primary" disabled={!answer.trim()}>Kiểm tra</button>
      <button className="button secondary" type="button" onClick={() => finish("revealed")}>Xem đáp án</button>
    </div>}
  </form>;
}
