"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { signIn } from "@/app/actions";
import { Brand, FlashcardArt } from "./branding";

export function Login({ review }: { review: boolean }) {
  const [error, action, pending] = useActionState(signIn, "");
  return <main className="login-page">
    <div className="login-layout">
      <section className="login-card">
        <Brand />
        <h1>Đăng nhập</h1>
        <p>Mở góc học từ vựng của bạn trên thiết bị này.</p>
        <form action={action} className="editor-form">
          <input name="next" type="hidden" value={review ? "review" : ""} />
          <label>Email<input name="email" type="email" autoComplete="username" required /></label>
          <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button primary" disabled={pending}>{pending ? "Đang đăng nhập…" : "Đăng nhập"}<ArrowRight size={17} /></button>
        </form>
        <Link href="/?demo=1" className="text-link">Trải nghiệm bản mẫu</Link>
      </section>
      <section className="login-visual" aria-label="Wordroom, góc học từ vựng Anh–Việt">
        <FlashcardArt />
        <div><span className="login-visual-tag"><LockKeyhole size={14} /> Không gian học cá nhân</span><h2>Mỗi ngày, nhớ thêm vài từ.</h2></div>
      </section>
    </div>
  </main>;
}
