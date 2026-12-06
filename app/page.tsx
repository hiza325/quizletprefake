import Link from "next/link";
import { StudyApp } from "@/components/study-app";
import { Login } from "@/components/login";
import { demoSnapshot } from "@/lib/demo";
import { isConfigured } from "@/lib/supabase";
import { serverClient } from "@/lib/supabase-server";
import type { Snapshot } from "@/lib/study";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ demo?: string; view?: string; deck?: string }> }) {
  const { demo, view, deck } = await searchParams;
  if (!isConfigured || demo === "1") {
    return <StudyApp initial={demoSnapshot()} initialView={view} initialDeck={deck} email={null} accountAvailable={isConfigured} />;
  }

  const supabase = await serverClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (!user && (!authError || authError.status && authError.status < 500)) return <Login review={view === "review"} />;
  if (user) {
    const { data, error } = await supabase.rpc("study_snapshot");
    if (!error && data) {
      return <StudyApp initial={data as Snapshot} initialView={view} initialDeck={deck} email={user.email ?? ""} userId={user.id} accountAvailable />;
    }
  }
  return <main className="login-page"><div className="login-card">
    <h1>Chưa tải được Wordroom</h1>
    <p>Hãy thử tải lại trang để kết nối với tài khoản của bạn.</p>
    <Link className="button primary" href={view === "review" ? "/?view=review" : "/"}>Thử lại</Link>
  </div></main>;
}
