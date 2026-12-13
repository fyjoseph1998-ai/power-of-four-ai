"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import AiAssistant from "@/components/ai-assistant";
import type {
  Course,
  CourseCategory,
  LearningModule,
  Lesson,
  LessonProgress,
} from "@/lib/learning/types";

interface DashboardLesson extends Lesson {
  progress?: LessonProgress;
}

interface DashboardModule extends LearningModule {
  lessons: DashboardLesson[];
}

interface DashboardCourse extends Course {
  modules: DashboardModule[];
}

interface DashboardCategory extends CourseCategory {
  courses: DashboardCourse[];
}

function CategoryIcon({ id }: { id: string }) {
  if (id === "english-communication") {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M4 7.5c4.3-1.6 8.3-1.1 12 1.4v17c-3.7-2.5-7.7-3-12-1.4v-17Z" />
        <path d="M28 7.5c-4.3-1.6-8.3-1.1-12 1.4v17c3.7-2.5 7.7-3 12-1.4v-17Z" />
      </svg>
    );
  }

  if (id === "computer-science-it") {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect x="4" y="5" width="24" height="17" rx="2.5" />
        <path d="M12 27h8m-4-5v5m-6-12 3-3-3-3m8 6h4" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect x="8" y="8" width="16" height="16" rx="3" />
      <path d="M12 4v4m8-4v4M12 24v4m8-4v4M4 12h4m-4 8h4m16-8h4m-4 8h4" />
      <path d="M12 19h8l-4-7-4 7Zm4-2v2" />
    </svg>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [studentName, setStudentName] = useState("Student");
  const [categories, setCategories] = useState<DashboardCategory[]>([]);
  const [overallProgress, setOverallProgress] = useState("—");
  const [completedLessons, setCompletedLessons] = useState("—");
  const [coursesInProgress, setCoursesInProgress] = useState("—");
  const [catalogStatus, setCatalogStatus] = useState("Loading published courses from Supabase…");
  const [isAdmin, setIsAdmin] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.getUser();

        if (error) {
          console.error("Unable to load the signed-in student.", error.message);
          return;
        }

        const user = data.user;
        if (!user) {
          router.replace("/login");
          return;
        }

        const metadataName =
          user.user_metadata?.full_name || user.email || "Student";
        if (active) {
          setStudentName(metadataName);
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("full_name, role")
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) {
          console.error("Unable to load the student's profile.", profileError.message);
          return;
        }

        if (active && profile?.full_name?.trim()) {
          setStudentName(profile.full_name.trim());
        }
        if (active) setIsAdmin(profile?.role === "admin");

        const [
          { data: categoryRows, error: categoryError },
          { data: courseRows, error: courseError },
          { data: moduleRows, error: moduleError },
          { data: lessonRows, error: lessonError },
          { data: progressRows, error: progressError },
        ] = await Promise.all([
          supabase.from("course_categories").select("id, slug, name, description, sort_order").order("sort_order"),
          supabase.from("courses").select("id, category_id, slug, title, description, is_published, sort_order").eq("is_published", true).order("sort_order"),
          supabase.from("modules").select("id, course_id, slug, title, description, is_published, sort_order").eq("is_published", true).order("sort_order"),
          supabase.from("lessons").select("id, module_id, slug, title, summary, is_published, sort_order").eq("is_published", true).order("sort_order"),
          supabase.from("lesson_progress").select("lesson_id, completed_at, first_started_at, last_opened_at, open_count"),
        ]);
        const catalogError = categoryError || courseError || moduleError || lessonError || progressError;
        if (catalogError) {
          console.error("Unable to load the student course catalog.", catalogError.message);
          if (active) {
            setCatalogStatus(`Course catalog is not connected yet. Apply the approved Supabase learning migration to load courses and progress. (${catalogError.message})`);
          }
          return;
        }

        const publishedCourses = (courseRows || []) as Course[];
        const publishedModules = (moduleRows || []) as LearningModule[];
        const publishedLessons = (lessonRows || []) as Lesson[];
        const progress = (progressRows || []) as LessonProgress[];
        const progressByLesson = new Map(progress.map((item) => [item.lesson_id, item]));
        const grouped: DashboardCategory[] = ((categoryRows || []) as CourseCategory[]).map((category) => ({
          ...category,
          courses: publishedCourses
            .filter((course) => course.category_id === category.id)
            .map((course) => ({
              ...course,
              modules: publishedModules
                .filter((module) => module.course_id === course.id)
                .map((module) => ({
                  ...module,
                  lessons: publishedLessons
                    .filter((lesson) => lesson.module_id === module.id)
                    .map((lesson) => ({
                      ...lesson,
                      progress: progressByLesson.get(lesson.id),
                    })),
                })),
            })),
        }));
        const lessonIds = new Set(publishedLessons.map((lesson) => lesson.id));
        const courseByLesson = new Map<string, string>();
        for (const module of publishedModules) {
          for (const lesson of publishedLessons.filter((item) => item.module_id === module.id)) {
            courseByLesson.set(lesson.id, module.course_id);
          }
        }
        const availableProgress = progress.filter((item) => lessonIds.has(item.lesson_id));
        const completed = availableProgress.filter((item) => item.completed_at).length;
        const totalLessonsByCourse = new Map<string, number>();
        const completedByCourse = new Map<string, number>();
        for (const lesson of publishedLessons) {
          const courseId = courseByLesson.get(lesson.id);
          if (!courseId) continue;
          totalLessonsByCourse.set(courseId, (totalLessonsByCourse.get(courseId) || 0) + 1);
          if (progressByLesson.get(lesson.id)?.completed_at) {
            completedByCourse.set(courseId, (completedByCourse.get(courseId) || 0) + 1);
          }
        }
        const progressCourseIds = new Set(
          availableProgress.map((item) => courseByLesson.get(item.lesson_id)).filter(Boolean)
        );
        const activeCourses = [...progressCourseIds].filter((courseId) =>
          (completedByCourse.get(courseId as string) || 0) < (totalLessonsByCourse.get(courseId as string) || 0)
        ).length;
        if (active) {
          setCategories(grouped);
          setCompletedLessons(String(completed));
          setOverallProgress(publishedLessons.length ? `${Math.round((completed / publishedLessons.length) * 100)}%` : "—");
          setCoursesInProgress(String(activeCourses));
          setCatalogStatus(publishedCourses.length
            ? "Published courses and lesson progress are loaded from Supabase."
            : "No courses are published yet. Draft content stays hidden until its translations, assessments, and media are complete.");
        }
      } catch (error) {
        console.error("Unable to load the signed-in student's name.", error);
        if (active) setCatalogStatus("Dashboard data could not be loaded. Please try again or contact support.");
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, [router]);

  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!query) {
      return categories;
    }

    return categories.filter((category) =>
      [
        category.name,
        category.description,
        ...category.courses.flatMap((course) => [
          course.title,
          course.description,
          ...course.modules.flatMap((module) => module.lessons.map((lesson) => lesson.title)),
        ]),
      ].some((value) => value.toLocaleLowerCase().includes(query))
    );
  }, [searchQuery]);

  return (
    <main className="dashboard-page" id="top">
      <header className="dashboard-topbar">
        <div className="dashboard-header-inner">
          <Link className="dashboard-brand" href="/" aria-label="Power of Four AI home">
            <svg className="dashboard-brand-mark" viewBox="0 0 40 40" aria-hidden="true">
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

          <nav className="dashboard-desktop-nav" aria-label="Main navigation">
            <Link href="/">Home</Link>
            <a href="#courses">My Courses</a>
            <a href="#progress">Progress</a>
            {isAdmin && <Link href="/admin">Manage Courses</Link>}
            <a href="#profile">Profile</a>
          </nav>

          <a className="dashboard-account" id="profile" href="#profile">
            <span className="dashboard-account-name">{studentName}</span>
            <span className="dashboard-avatar" aria-hidden="true">
              {studentName.charAt(0).toUpperCase()}
            </span>
          </a>
        </div>
      </header>

      <div className="dashboard-content">
        <section className="dashboard-hero" aria-labelledby="welcome-heading">
          <div className="dashboard-hero-art">
            <Image
              src="/ai-mentor.svg"
              alt="A Black woman AI mentor with natural curls, glowing purple headphones, silver futuristic armor, and a laptop"
              width={720}
              height={560}
              priority
              sizes="(max-width: 760px) 100vw, 55vw"
              className="dashboard-hero-image"
            />
          </div>

          <div className="dashboard-hero-copy">
            <p className="dashboard-eyebrow">YOUR FUTURE STARTS HERE</p>
            <h1 id="welcome-heading">
              Welcome back,
              <span>{studentName}!</span>
            </h1>
            <p className="dashboard-hero-description">
              Continue your learning journey and build the skills for your future.
            </p>
            <div className="dashboard-hero-actions">
              <AiAssistant className="dashboard-assistant-button">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 8 8 0 0 1-3.2-.7L4 20l1.5-4A7.5 7.5 0 1 1 20 11.5Z" />
                  <path d="M8.5 11.5h.01m4 0h.01m4 0h.01" />
                </svg>
                AI Assistant
              </AiAssistant>
            </div>
          </div>
        </section>

        <section className="dashboard-stats" id="progress" aria-label="Student statistics">
          <article className="dashboard-stat-card">
            <span className="dashboard-stat-icon" aria-hidden="true">◈</span>
            <div>
              <h2>Overall Progress</h2>
              <p>{overallProgress}</p>
            </div>
          </article>
          <article className="dashboard-stat-card">
            <span className="dashboard-stat-icon" aria-hidden="true">✓</span>
            <div>
              <h2>Lessons Completed</h2>
              <p>{completedLessons}</p>
            </div>
          </article>
          <article className="dashboard-stat-card">
            <span className="dashboard-stat-icon" aria-hidden="true">▥</span>
            <div>
              <h2>Courses in Progress</h2>
              <p>{coursesInProgress}</p>
            </div>
          </article>
        </section>
        <p className="dashboard-data-note">
          {catalogStatus}
        </p>

        <section className="dashboard-catalog" id="courses" aria-labelledby="courses-heading">
          <div className="dashboard-catalog-heading">
            <div>
              <p className="dashboard-eyebrow dashboard-eyebrow-light">YOUR LEARNING PATH</p>
              <h2 id="courses-heading">My Courses</h2>
            </div>
            <label className="dashboard-search">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.5 4.5" />
              </svg>
              <span className="dashboard-visually-hidden">Search courses</span>
              <input
                type="search"
                placeholder="Search courses or categories..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </label>
          </div>
          <p className="dashboard-catalog-note">
            Only published course content is shown. Draft or unfinished translations remain hidden.
          </p>

          <div className="dashboard-category-list">
            {filteredCategories.map((category) => {
              const isExpanded = expandedCategory === category.id;
              const panelId = `dashboard-category-${category.id}`;

              return (
                <article
                  className={`dashboard-category dashboard-category-${category.slug}`}
                  key={category.id}
                >
                  <button
                    className="dashboard-category-toggle"
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={panelId}
                    onClick={() =>
                      setExpandedCategory(isExpanded ? null : category.id)
                    }
                  >
                    <span className="dashboard-category-icon">
                      <CategoryIcon id={category.slug} />
                    </span>
                    <span className="dashboard-category-copy">
                      <span className="dashboard-category-title">{category.name}</span>
                      <span className="dashboard-category-description">{category.description}</span>
                    </span>
                    <span className="dashboard-category-chevron" aria-hidden="true">
                      {isExpanded ? "−" : "+"}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="dashboard-category-content" id={panelId}>
                      {category.courses.length ? (
                        <div className="dashboard-course-stack">
                          {category.courses.map((course) => (
                            <article className="dashboard-course-item" key={course.id}>
                              <div className="dashboard-course-item-heading">
                                <div>
                                  <h3>{course.title}</h3>
                                  <p>{course.description}</p>
                                </div>
                                <Link className="dashboard-course-link" href={`/course?slug=${course.slug}`}>
                                  Explore course <span aria-hidden="true">→</span>
                                </Link>
                              </div>
                              {course.modules.map((module) => (
                                <div className="dashboard-module-preview" key={module.id}>
                                  <h4>{module.title}</h4>
                                  <ul>
                                    {module.lessons.map((lesson) => (
                                      <li key={lesson.id}>
                                        <Link href={`/lesson?id=${lesson.id}&lang=en`}>
                                          <span>{lesson.title}</span>
                                          <small className={lesson.progress?.completed_at ? "is-complete" : ""}>
                                            {lesson.progress?.completed_at ? "Completed" : lesson.progress ? "Started" : "Not started"}
                                          </small>
                                        </Link>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ))}
                            </article>
                          ))}
                        </div>
                      ) : (
                        <p className="dashboard-category-empty">
                          No published courses yet. Draft content is kept hidden until it is complete and reviewed.
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            {searchQuery.trim() && filteredCategories.length === 0 && categories.length > 0 && (
              <p className="dashboard-empty-search" role="status">
                No courses or categories match “{searchQuery}”.
              </p>
            )}
          </div>
        </section>
      </div>

      <nav className="dashboard-mobile-nav" aria-label="Mobile navigation">
        <Link href="#top" aria-current="page">
          <span aria-hidden="true">⌂</span>
          Home
        </Link>
        <a href="#courses">
          <span aria-hidden="true">▤</span>
          My Courses
        </a>
        <a href="#progress">
          <span aria-hidden="true">◈</span>
          Progress
        </a>
        <a href="#profile">
          <span aria-hidden="true">○</span>
          Profile
        </a>
      </nav>
    </main>
  );
}
