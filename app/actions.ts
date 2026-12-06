"use server";

import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase-server";
import { isConfigured } from "@/lib/supabase";

export async function signIn(_previous: string, form: FormData) {
  if (!isConfigured) return "Wordroom chưa được kết nối với Supabase.";
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return "Hãy nhập email và mật khẩu.";
  const supabase = await serverClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return "Không thể đăng nhập. Hãy kiểm tra email và mật khẩu.";
  redirect(form.get("next") === "review" ? "/?view=review" : "/");
}

export async function signOut() {
  const supabase = await serverClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
