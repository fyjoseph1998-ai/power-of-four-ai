
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PublicSiteHeader } from "@/components/public-info-page";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setMessage("");

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      setMessage("Login successful!");
      router.push("/dashboard");
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unexpected authentication error.";
      setMessage(`Unable to sign in: ${detail}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <PublicSiteHeader showAuthActions={false} />
      <div className="auth-content">
        <section className="auth-card" aria-labelledby="login-title">
          <p className="auth-eyebrow">WELCOME BACK</p>
          <h1 id="login-title">Sign in to Power of Four AI</h1>
          <p className="auth-intro">Continue learning where you left off.</p>

          <form className="auth-form" onSubmit={handleLogin}>
            <div className="auth-field">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? "Signing in..." : "Log In"}
            </button>
          </form>

          {message && (
            <p className="auth-feedback" role="status" aria-live="polite">
              {message}
            </p>
          )}

          <p className="auth-switch">
            Don&apos;t have an account? <Link href="/register">Create Account</Link>
          </p>
          <Link className="auth-home-link" href="/">
            Back to home
          </Link>
        </section>
      </div>
    </main>
  );
}
