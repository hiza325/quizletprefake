import { BookOpen, Sparkles } from "lucide-react";

export function Brand() {
  return <span className="brand">
    <span className="brand-icon"><BookOpen size={21} strokeWidth={2.3} /></span>
    <span>wordroom<span className="brand-period">.</span></span>
  </span>;
}

export function FlashcardArt() {
  return <div className="flashcard-art" aria-hidden="true">
    <span className="art-orbit orbit-one" /><span className="art-orbit orbit-two" />
    <span className="art-dot dot-one" /><span className="art-dot dot-two" /><span className="art-dot dot-three" />
    <Sparkles size={31} className="art-sparkle sparkle-left" strokeWidth={1.6} />
    <Sparkles size={24} className="art-sparkle sparkle-right" strokeWidth={1.6} />
    <div className="art-card art-card-behind"><span>A</span></div>
    <div className="art-card art-card-front">
      <span className="art-mini"><BookOpen size={15} /> EN</span>
      <strong>hello!</strong>
      <span className="art-line" />
      <span className="art-translation">xin chào</span>
    </div>
  </div>;
}
