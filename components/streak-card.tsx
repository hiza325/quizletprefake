import { Check, Flame } from "lucide-react";
import { addDays, shortDate, type StudyStreak } from "@/lib/study";

const weekday = new Intl.DateTimeFormat("vi-VN", { weekday: "short", timeZone: "UTC" });

export function StreakCard({ streak, today }: { streak: StudyStreak; today: string }) {
  const studied = new Set(streak.recent);
  return <section className="surface streak-card" aria-labelledby="streak-heading">
    <div className="streak-summary">
      <span className="stat-icon theme-peach"><Flame size={23} aria-hidden="true" /></span>
      <div>
        <h2 id="streak-heading">Chuỗi học tập</h2>
        <p className="streak-count"><strong>{streak.current}</strong> ngày liên tiếp</p>
        <p className="streak-record">Kỷ lục <strong>{streak.longest} ngày</strong></p>
      </div>
    </div>
    <div className="streak-history">
      <h3>7 ngày gần nhất</h3>
      <ol className="streak-week" aria-label="Lịch sử ôn 7 ngày gần nhất">
        {Array.from({ length: 7 }, (_, index) => {
          const day = addDays(today, index - 6);
          const completed = studied.has(day);
          const isToday = day === today;
          return <li key={day} className={isToday ? "streak-today" : ""} aria-current={isToday ? "date" : undefined}
            title={`${shortDate(day)} · ${completed ? "Đã ôn" : "Chưa ôn"}`}>
            <span className="visually-hidden">{isToday ? "Hôm nay, " : ""}{shortDate(day)}, {completed ? "đã ôn" : "chưa ôn"}</span>
            <span aria-hidden="true">{weekday.format(new Date(`${day}T00:00:00Z`))}</span>
            <span aria-hidden="true" className={`streak-day ${completed ? "streak-completed" : ""}`}>
              {completed ? <Check size={15} strokeWidth={2.5} /> : <span />}
            </span>
          </li>;
        })}
      </ol>
      <p role="status">{studied.has(today) ? "Hôm nay bạn đã giữ chuỗi." : "Ôn ít nhất 1 thẻ đến hạn để tính hôm nay."}</p>
    </div>
  </section>;
}
