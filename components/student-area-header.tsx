"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type StudentArea = "progress" | "profile";

export function StudentAreaHeader({ active }: { active: StudentArea }) {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    setLogoutError("");

    try {
      const { error } = await createClient().auth.signOut({ scope: "local" });
      if (error) {
        console.error("Unable to sign out the student.", error.message);
        setLogoutError(`Unable to log out: ${error.message}`);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "Unexpected sign-out error.";
      console.error("Unable to sign out the student.", error);
      setLogoutError(`Unable to log out: ${detail}`);
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="dashboard-topbar">
      <div className="dashboard-header-inner">
        <Link
          className="dashboard-brand"
          href="/dashboard#top"
          aria-label="Power of Four AI student dashboard"
        >
          <svg
            className="dashboard-brand-mark"
            viewBox="0 0 40 40"
            aria-hidden="true"
          >
            <ellipse cx="20" cy="20" rx="16" ry="7" />
            <ellipse cx="20" cy="20" rx="16" ry="7" transform="rotate(60 20 20)" />
            <ellipse cx="20" cy="20" rx="16" ry="7" transform="rotate(120 20 20)" />
            <circle cx="20" cy="20" r="2.3" />
          </svg>
          <span className="dashboard-brand-copy">
            <span className="dashboard-brand-name">Power of Four <b>AI</b></span>
            <span className="dashboard-tagline">Learn <i>•</i> Practice <i>•</i> Build <i>•</i> Grow</span>
          </span>
        </Link>

        <nav className="dashboard-desktop-nav" aria-label="Student navigation">
          <Link href="/dashboard#top">Home</Link>
          <Link href="/dashboard#courses">My Courses</Link>
          <Link href="/progress" aria-current={active === "progress" ? "page" : undefined}>Progress</Link>
          <Link href="/profile" aria-current={active === "profile" ? "page" : undefined}>Profile</Link>
        </nav>

        <button
          className="student-page-logout"
          type="button"
          disabled={isLoggingOut}
          onClick={() => void handleLogout()}
        >
          {isLoggingOut ? "Logging out…" : "Log Out"}
        </button>
      </div>
      {logoutError && (
        <p className="student-header-logout-error" role="alert">
          {logoutError}
        </p>
      )}
      <nav className="dashboard-mobile-nav" aria-label="Mobile student navigation">
        <Link href="/dashboard#top">
          <span aria-hidden="true">⌂</span>
          Home
        </Link>
        <Link href="/dashboard#courses">
          <span aria-hidden="true">▤</span>
          My Courses
        </Link>
        <Link href="/progress" aria-current={active === "progress" ? "page" : undefined}>
          <span aria-hidden="true">◈</span>
          Progress
        </Link>
        <Link href="/profile" aria-current={active === "profile" ? "page" : undefined}>
          <span aria-hidden="true">○</span>
          Profile
        </Link>
      </nav>
    </header>
  );
}
