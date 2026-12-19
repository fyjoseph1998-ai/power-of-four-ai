
"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { PublicSiteHeader } from "@/components/public-info-page";

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setMessage("");
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      setMessage(
        "Your account was created. Please check your email if verification is required. Your access will be pending approval."
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unexpected authentication error.";
      setMessage(`Unable to create your account: ${detail}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <PublicSiteHeader showAuthActions={false} />
      <div className="auth-content">
        <section className="auth-card" aria-labelledby="register-title">
          <p className="auth-eyebrow">CREATE YOUR ACCOUNT</p>
          <h1 id="register-title">Join Power of Four AI</h1>
          <p className="auth-intro">
            Create an account to begin your learning journey.
          </p>

          <form className="auth-form" onSubmit={handleRegister}>
            <div className="auth-field">
              <label htmlFor="register-name">Full name</label>
              <input
                id="register-name"
                name="fullName"
                type="text"
                autoComplete="name"
                placeholder="Your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-email">Email address</label>
              <input
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="Your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-password">Password</label>
              <input
                id="register-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>

            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? "Creating account..." : "Create Account"}
            </button>
          </form>

          {message && (
            <p className="auth-feedback" role="status" aria-live="polite">
              {message}
            </p>
          )}

          <p className="auth-switch">
            Already have an account? <Link href="/login">Log In</Link>
          </p>
          <Link className="auth-home-link" href="/">
            Back to home
          </Link>
        </section>
      </div>
    </main>
  );
}
