import { addDays, defaultSettings, localDay, type Snapshot, type Theme } from "./study";

const sampleDecks = [
  { title: "Giao tiếp hằng ngày", description: "Những từ và cụm từ dùng trong các cuộc trò chuyện thường ngày.", theme: "violet",
    words: [
      ["catch up", "trò chuyện để hỏi thăm tình hình gần đây", "Let’s catch up over coffee this weekend."],
      ["by the way", "nhân tiện", "By the way, I loved your presentation."],
      ["make sense", "có lý, dễ hiểu", "That explanation makes sense."],
      ["take your time", "cứ từ từ, không cần vội", "Take your time. We have all afternoon."],
    ] },
  { title: "Tiếng Anh du lịch", description: "Từ vựng hữu ích ở sân bay, khách sạn và trên đường đi.", theme: "peach",
    words: [
      ["boarding pass", "thẻ lên máy bay", "Please have your boarding pass ready."],
      ["layover", "thời gian quá cảnh", "We have a two-hour layover in Seoul."],
      ["round trip", "chuyến đi khứ hồi", "I’d like to book a round trip to Hanoi."],
      ["luggage", "hành lý", "Where can I pick up my luggage?"],
    ] },
  { title: "Công việc & học tập", description: "Từ vựng cho bài tập, cuộc họp và email công việc.", theme: "mint",
    words: [
      ["deadline", "hạn chót", "The deadline is next Friday."],
      ["take notes", "ghi chú", "I always take notes during meetings."],
      ["feedback", "phản hồi, góp ý", "Thanks for your feedback on my draft."],
      ["prioritize", "ưu tiên", "We need to prioritize the most urgent tasks."],
    ] },
];

export function demoSnapshot(): Snapshot {
  const today = localDay();
  return {
    today,
    decks: sampleDecks.map(({ title, description, theme }, index) => ({
      id: `sample-${index}`, title, description, theme: theme as Theme,
    })),
    cards: sampleDecks.flatMap(({ words }, deckIndex) => words.map(([english, vietnamese, example], index) => {
      const due = index < 4 - deckIndex;
      return {
        id: `sample-${deckIndex}-${index}`, deck_id: `sample-${deckIndex}`, english, vietnamese, example,
        stage: due ? 0 : 1, version: due ? 0 : 1, due_on: due ? today : addDays(today, 1),
      };
    })),
    reviewed: 0,
    settings: defaultSettings,
    streak: { current: 0, longest: 0, recent: [] },
  };
}
