import Image from "next/image";
import Link from "next/link";

const learningAreas = [
  "AI Skills",
  "English & Communication",
  "Computer Skills (IT)",
  "Productivity (Excel, Word, etc.)",
];

const features = [
  {
    title: "Online Courses",
    description: "Explore structured lessons across practical subjects.",
    href: "/dashboard#courses",
    icon: (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="m2 12 14-7 14 7-14 7L2 12Z" />
        <path d="M7 15v8c5 4 13 4 18 0v-8M30 12v9" />
      </svg>
    ),
  },
  {
    title: "Hands-on Practice",
    description: "Build skills with activities inside your lessons.",
    href: "/dashboard#courses",
    icon: (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect x="4" y="5" width="24" height="17" rx="2.5" />
        <path d="M12 27h8m-4-5v5M9 10h14m-14 4h9" />
      </svg>
    ),
  },
  {
    title: "Track Your Progress",
    description: "See completed lessons and course progress.",
    href: "/progress",
    icon: (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M4 27h25M7 23V15h5v8m4 0V9h5v14m4 0V5h5v18" />
      </svg>
    ),
  },
  {
    title: "Earn a Certificate",
    description: "Review certificates issued for your courses.",
    href: "/progress#certificates",
    icon: (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M5 4h22v18H5zM10 9h12m-12 5h8" />
        <circle cx="22" cy="22" r="5" />
        <path d="m19 26-1 5 4-2 4 2-1-5" />
      </svg>
    ),
  },
  {
    title: "Learn in Multiple Languages",
    description: "Choose an available language within a course.",
    href: "/dashboard#courses",
    icon: (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="12" cy="10" r="5" />
        <path d="M3 27v-2a9 9 0 0 1 18 0v2H3Zm19-18a5 5 0 1 1 0 10m2 2a8 8 0 0 1 5 7v1h-5" />
      </svg>
    ),
  },
];

export default function Home() {
  return (
    <main className="landing-page" id="home">
      <section
        className="landing-desktop-reference"
        aria-label="Power of Four AI homepage design"
      >
        <h1 className="landing-sr-only">Welcome to Power of Four AI</h1>
        <Image
          src="/images/power-of-four-classroom.png"
          alt="Power of Four AI classroom with three fictional instructors and learning areas"
          width={1672}
          height={941}
          loading="eager"
          sizes="100vw"
          className="landing-reference-image"
        />
        <Link
          href="/"
          className="landing-hotspot landing-hotspot-logo"
          aria-label="Power of Four AI home"
        />
        <nav className="landing-reference-nav" aria-label="Main navigation">
          <Link href="/" className="landing-hotspot landing-hotspot-home">
            Home
          </Link>
          <Link
            href="/dashboard#courses"
            className="landing-hotspot landing-hotspot-courses"
          >
            Courses
          </Link>
          <Link href="/about" className="landing-hotspot landing-hotspot-about">
            About
          </Link>
          <Link
            href="/pricing"
            className="landing-hotspot landing-hotspot-pricing"
          >
            Pricing
          </Link>
          <Link
            href="/contact"
            className="landing-hotspot landing-hotspot-contact"
          >
            Contact
          </Link>
          <Link
            href="/login"
            className="landing-hotspot landing-hotspot-login"
          >
            Log In
          </Link>
          <Link
            href="/register"
            className="landing-hotspot landing-hotspot-register"
          >
            Create Account
          </Link>
        </nav>
        <Link
          href="/dashboard#courses"
          className="landing-hotspot landing-hotspot-explore"
          aria-label="Explore Courses"
        />
        <div className="landing-feature-image-cover" aria-hidden="true" />
      </section>

      <div className="landing-mobile-layout">
        <header className="landing-mobile-header">
          <Link href="/" className="landing-mobile-logo">
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <ellipse cx="24" cy="24" rx="21" ry="8" />
              <ellipse cx="24" cy="24" rx="21" ry="8" transform="rotate(60 24 24)" />
              <ellipse cx="24" cy="24" rx="21" ry="8" transform="rotate(120 24 24)" />
              <circle cx="24" cy="24" r="3" />
            </svg>
            <span>Power of Four AI</span>
          </Link>
          <nav className="landing-mobile-nav" aria-label="Main navigation">
            <Link href="/">Home</Link>
            <Link href="/dashboard#courses">Courses</Link>
            <Link href="/about">About</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/login">Log In</Link>
            <Link href="/register">Create Account</Link>
          </nav>
        </header>

        <section className="landing-mobile-hero" aria-labelledby="landing-title">
          <h1 id="landing-title">
            Welcome to
            <span>Power of Four AI</span>
          </h1>
          <p>Learn. Practice. Build. Grow.</p>
          <Link
            href="/dashboard#courses"
            className="landing-mobile-explore"
          >
            Explore Courses <span aria-hidden="true">→</span>
          </Link>
          <div className="landing-mobile-art">
            <Image
              src="/images/power-of-four-classroom.png"
              alt="Three fictional AI-created women instructors in a purple classroom"
              width={1672}
              height={941}
              loading="eager"
              sizes="100vw"
              className="landing-mobile-image"
            />
          </div>
        </section>

        <section
          className="landing-mobile-categories"
          id="courses"
          aria-label="Learning areas"
        >
          {learningAreas.map((area) => (
            <Link href="/dashboard#courses" key={area}>
              {area}
            </Link>
          ))}
        </section>

      </div>

      <section
        className="landing-feature-strip"
        id="learning-features"
        aria-label="Learning features"
      >
        {features.map((feature) => (
          <Link className="landing-feature-card" href={feature.href} key={feature.title}>
            <span className="landing-feature-icon">{feature.icon}</span>
            <span className="landing-feature-copy">
              <strong>{feature.title}</strong>
              <span>{feature.description}</span>
            </span>
            <span className="landing-feature-arrow" aria-hidden="true">→</span>
          </Link>
        ))}
      </section>
    </main>
  );
}
