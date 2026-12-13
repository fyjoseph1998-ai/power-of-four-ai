import Link from "next/link";

export default function Home() {
  return (
    <main className="landing-page">
      <section className="landing-card">
        <p className="landing-brand">POWER OF FOUR AI</p>
        <h1>
          Learn with purpose.
          <span>Build with confidence.</span>
        </h1>
        <p>
          Learn, practice, build, and grow through structured courses in
          communication, computer science, and artificial intelligence.
          Course availability and student progress are shown only from verified
          platform records.
        </p>
        <div className="landing-actions">
          <Link href="/login">Sign in</Link>
          <Link href="/register">Create account</Link>
        </div>
      </section>
    </main>
  );
}
