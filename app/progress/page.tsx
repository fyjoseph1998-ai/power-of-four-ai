"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { StudentAreaHeader } from "@/components/student-area-header";
import {
  loadStudentLearningSummary,
  type StudentLearningSummary,
} from "@/lib/learning/student-summary";
import { createClient } from "@/lib/supabase/client";

export default function ProgressPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<StudentLearningSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProgress() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.getUser();

        if (!data.user) {
          router.replace("/login");
          return;
        }
        if (error) {
          throw new Error(`Sign-in could not be verified: ${error.message}`);
        }

        const studentSummary = await loadStudentLearningSummary(data.user.id);
        if (active) setSummary(studentSummary);
      } catch (error) {
        const detail =
          error instanceof Error ? error.message : "Unexpected progress error.";
        console.error("Unable to load student progress.", error);
        if (active) setErrorMessage(detail);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadProgress();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="dashboard-page student-data-page">
      <StudentAreaHeader active="progress" />
      <div className="student-page-content">
        <header className="student-page-heading">
          <p className="dashboard-eyebrow dashboard-eyebrow-light">YOUR LEARNING JOURNEY</p>
          <h1>Progress</h1>
          <p>Progress is calculated from your published lessons and Supabase records.</p>
        </header>

        {isLoading ? (
          <p className="student-page-message" role="status">Loading your progress…</p>
        ) : errorMessage ? (
          <p className="student-page-message student-page-error" role="alert">{errorMessage}</p>
        ) : summary ? (
          <>
            <section className="student-metric-grid" aria-label="Learning statistics">
              <article className="student-metric-card">
                <span>Overall progress</span>
                <strong>
                  {summary.overallProgressPercent === null
                    ? "—"
                    : `${summary.overallProgressPercent}%`}
                </strong>
                <small>Across published lessons</small>
              </article>
              <article className="student-metric-card">
                <span>Lessons completed</span>
                <strong>
                  {summary.completedLessons} / {summary.totalPublishedLessons}
                </strong>
                <small>Recorded as complete in Supabase</small>
              </article>
              <article className="student-metric-card">
                <span>Courses in progress</span>
                <strong>{summary.coursesInProgress.length}</strong>
                <small>Courses with started, unfinished lessons</small>
              </article>
              <article className="student-metric-card">
                <span>Courses completed</span>
                <strong>{summary.completedCourses.length}</strong>
                <small>All published lessons completed</small>
              </article>
              <article className="student-metric-card">
                <span>Certificates earned</span>
                <strong>{summary.earnedCertificates.length}</strong>
                <small>Issued, approved, and paid certificates</small>
              </article>
            </section>

            {summary.overallProgressPercent === null && (
              <p className="student-page-message">
                Progress is unavailable until published lessons are available.
              </p>
            )}

            <section className="student-panel" aria-labelledby="course-progress-heading">
              <div className="student-panel-heading">
                <div>
                  <p className="dashboard-eyebrow dashboard-eyebrow-light">COURSE OVERVIEW</p>
                  <h2 id="course-progress-heading">Your courses</h2>
                </div>
                <Link href="/dashboard#courses">Open course catalog →</Link>
              </div>
              {summary.courses.length ? (
                <div className="student-course-progress-list">
                  {summary.courses.map((course) => (
                    <article className="student-course-progress" key={course.id}>
                      <div className="student-course-progress-heading">
                        <div>
                          <h3>{course.title}</h3>
                          <p>
                            {course.totalLessons
                              ? `${course.completedLessons} of ${course.totalLessons} lessons completed`
                              : "No published lessons available"}
                          </p>
                        </div>
                        <span className={`student-course-status is-${course.status}`}>
                          {course.status === "not_started"
                            ? "Not started"
                            : course.status === "completed"
                              ? "Completed"
                              : "In progress"}
                        </span>
                      </div>
                      <div
                        className="student-progress-track"
                        role="progressbar"
                        aria-label={`${course.title} progress`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={course.progressPercent}
                      >
                        <span style={{ width: `${course.progressPercent}%` }} />
                      </div>
                      <Link href={`/course?slug=${encodeURIComponent(course.slug)}`}>
                        Open course <span aria-hidden="true">→</span>
                      </Link>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="student-page-empty">No published courses are available yet.</p>
              )}
            </section>

            <section
              className="student-panel"
              id="certificates"
              aria-labelledby="earned-certificates-heading"
            >
              <div className="student-panel-heading">
                <div>
                  <p className="dashboard-eyebrow dashboard-eyebrow-light">ACHIEVEMENTS</p>
                  <h2 id="earned-certificates-heading">Certificates earned</h2>
                </div>
              </div>
              {summary.earnedCertificates.length ? (
                <ul className="student-certificate-list">
                  {summary.earnedCertificates.map((certificate) => (
                    <li key={`${certificate.courseId}-certificate`}>
                      <span className="student-certificate-icon" aria-hidden="true">✦</span>
                      <span>
                        <strong>{certificate.courseTitle}</strong>
                        <small>Certificate issued</small>
                      </span>
                      {certificate.courseSlug && (
                        <Link href={`/course?slug=${encodeURIComponent(certificate.courseSlug)}`}>
                          View course
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="student-page-empty">
                  No issued certificates were found for this account.
                </p>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
