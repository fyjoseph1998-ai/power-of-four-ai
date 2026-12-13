
"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setLoading(true);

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

    setLoading(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage(
      "Your account was created. Please check your email if verification is required. Your access will be pending approval."
    );
  }

  return (
    <main style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      background: "#f4f7f5",
      padding: "24px"
    }}>
      <div style={{
        background: "white",
        padding: "40px",
        borderRadius: "16px",
        width: "100%",
        maxWidth: "440px",
        boxShadow: "0 8px 30px #00000010"
      }}>
        <h1 style={{ color: "#174b38", textAlign: "center" }}>
          Create Your Account
        </h1>

        <p style={{ textAlign: "center", color: "#666" }}>
          Join Power of Four AI and start learning.
        </p>

        <form onSubmit={handleRegister}>
          <label>Full name</label>
          <input
            type="text"
            placeholder="Your full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            style={{ width: "100%", padding: "12px", margin: "10px 0 20px" }}
          />

          <label>Email address</label>
          <input
            type="email"
            placeholder="Your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: "100%", padding: "12px", margin: "10px 0 20px" }}
          />

          <label>Password</label>
          <input
            type="password"
            placeholder="Create a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
            style={{ width: "100%", padding: "12px", margin: "10px 0 20px" }}
          />

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              padding: "14px",
              background: "#174b38",
              color: "white",
              border: "none",
              borderRadius: "8px",
              cursor: "pointer"
            }}
          >
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>

        {message && (
          <p style={{ marginTop: "20px", color: "#174b38" }}>
            {message}
          </p>
        )}

        <p style={{ textAlign: "center", marginTop: "24px" }}>
          Already have an account?{" "}
          <Link href="/login" style={{ color: "#174b38" }}>
            Login
          </Link>
        </p>
      </div>
    </main>
  );
}
