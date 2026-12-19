import Link from "next/link";
import type { ReactNode } from "react";

type PublicInfoPageProps = {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
};

export function PublicSiteHeader({
  showAuthActions = true,
}: {
  showAuthActions?: boolean;
}) {
  return (
    <header className="public-site-header">
      <Link href="/" className="public-site-brand" aria-label="Power of Four AI home">
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <ellipse cx="24" cy="24" rx="21" ry="8" />
          <ellipse cx="24" cy="24" rx="21" ry="8" transform="rotate(60 24 24)" />
          <ellipse cx="24" cy="24" rx="21" ry="8" transform="rotate(120 24 24)" />
          <circle cx="24" cy="24" r="3" />
        </svg>
        <span>
          Power of Four <b>AI</b>
        </span>
      </Link>

      <nav className="public-site-nav" aria-label="Main navigation">
        <Link href="/">Home</Link>
        <Link href="/dashboard#courses">Courses</Link>
        <Link href="/about">About</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/contact">Contact</Link>
      </nav>

      {showAuthActions && (
        <div className="public-site-actions">
          <Link href="/login">Log In</Link>
          <Link href="/register" className="public-site-create-account">
            Create Account
          </Link>
        </div>
      )}
    </header>
  );
}

export default function PublicInfoPage({
  eyebrow,
  title,
  intro,
  children,
}: PublicInfoPageProps) {
  return (
    <main className="public-info-page">
      <PublicSiteHeader />
      <div className="public-info-wrap">
        <section className="public-info-card">
          <p className="public-info-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="public-info-intro">{intro}</p>
          <div className="public-info-content">{children}</div>
        </section>
      </div>
      <footer className="public-info-footer">
        <Link href="/">Power of Four AI</Link>
        <span>Learn. Practice. Build. Grow.</span>
      </footer>
    </main>
  );
}
