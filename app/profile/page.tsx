"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { StudentAreaHeader } from "@/components/student-area-header";
import {
  loadStudentLearningSummary,
  type StudentLearningSummary,
} from "@/lib/learning/student-summary";
import { createClient } from "@/lib/supabase/client";

interface StudentProfile {
  full_name: string | null;
  role: string | null;
}

function readName(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function getInitials(name: string, email: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length) {
    return words.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  }
  return email.trim().charAt(0).toUpperCase() || "?";
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [metadataName, setMetadataName] = useState("");
  const [summary, setSummary] = useState<StudentLearningSummary | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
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
        if (!active) return;

        setUser(data.user);
        setMetadataName(
          readName(data.user.user_metadata?.full_name) ||
            readName(data.user.user_metadata?.name),
        );

        const [profileResult, summaryResult] = await Promise.allSettled([
          supabase
            .from("profiles")
            .select("full_name, role")
            .eq("id", data.user.id)
            .maybeSingle(),
          loadStudentLearningSummary(data.user.id),
        ]);
        if (!active) return;

        if (profileResult.status === "fulfilled") {
          if (profileResult.value.error) {
            console.error(
              "Unable to load the student's profile.",
              profileResult.value.error.message,
            );
            setProfileError(
              `Profile details could not be loaded: ${profileResult.value.error.message}`,
            );
          } else {
            const currentProfile = profileResult.value.data as StudentProfile | null;
            setProfile(currentProfile);
            setNameDraft(currentProfile?.full_name || "");
          }
        } else {
          const detail =
            profileResult.reason instanceof Error
              ? profileResult.reason.message
              : "Unexpected profile lookup error.";
          setProfileError(`Profile details could not be loaded: ${detail}`);
        }

        if (summaryResult.status === "fulfilled") {
          setSummary(summaryResult.value);
        } else {
          const detail =
            summaryResult.reason instanceof Error
              ? summaryResult.reason.message
              : "Unexpected learning summary error.";
          console.error("Unable to load the student's learning summary.", summaryResult.reason);
          setErrorMessage(detail);
        }
      } catch (error) {
        const detail =
          error instanceof Error ? error.message : "Unexpected profile error.";
        console.error("Unable to load the student profile.", error);
        if (active) setErrorMessage(detail);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, [router]);

  const displayName = useMemo(
    () => readName(profile?.full_name) || metadataName || "",
    [metadataName, profile?.full_name],
  );
  const email = user?.email || "";

  async function saveDisplayName(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !profile || isSaving) return;

    const fullName = nameDraft.trim().replace(/\s+/g, " ");
    if (fullName.length < 2 || fullName.length > 100) {
      setSaveMessage("Enter a name between 2 and 100 characters.");
      return;
    }

    setIsSaving(true);
    setSaveMessage("");

    try {
      const { data, error } = await createClient()
        .from("profiles")
        .update({ full_name: fullName })
        .eq("id", user.id)
        .select("full_name, role")
        .maybeSingle();

      if (error) {
        console.error("Unable to update the student's display name.", error.message);
        setSaveMessage(`Display name could not be saved: ${error.message}`);
        return;
      }
      if (!data) {
        setSaveMessage("Display name could not be saved because profile update access is unavailable.");
        return;
      }

      setProfile(data as StudentProfile);
      setNameDraft(data.full_name || "");
      setSaveMessage("Display name updated.");
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "Unexpected profile update error.";
      console.error("Unable to update the student's display name.", error);
      setSaveMessage(`Display name could not be saved: ${detail}`);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="dashboard-page student-data-page">
      <StudentAreaHeader active="profile" />
      <div className="student-page-content">
        <header className="student-page-heading">
          <p className="dashboard-eyebrow dashboard-eyebrow-light">YOUR ACCOUNT</p>
          <h1>Profile</h1>
          <p>View your account details and learning activity.</p>
        </header>

        {isLoading ? (
          <p className="student-page-message" role="status">Loading your profile…</p>
        ) : errorMessage ? (
          <p className="student-page-message student-page-error" role="alert">{errorMessage}</p>
        ) : (
          <>
            <section className="student-profile-identity student-panel" aria-label="Student identity">
              <div className="student-profile-initials" aria-hidden="true">
                {getInitials(displayName, email)}
              </div>
              <div>
                <p className="dashboard-eyebrow dashboard-eyebrow-light">PROFILE</p>
                <h2>{displayName || "Name not provided"}</h2>
                <p>{email || "Email address unavailable"}</p>
              </div>
            </section>

            {profileError && (
              <p className="student-page-message student-page-error" role="alert">{profileError}</p>
            )}

            {profile && (
              <section className="student-panel" aria-labelledby="edit-profile-heading">
                <div className="student-panel-heading">
                  <div>
                    <p className="dashboard-eyebrow dashboard-eyebrow-light">EDIT PROFILE</p>
                    <h2 id="edit-profile-heading">Display name</h2>
                  </div>
                </div>
                <form className="student-profile-form" onSubmit={saveDisplayName}>
                  <label htmlFor="student-display-name">Name shown on your account</label>
                  <div className="student-profile-form-row">
                    <input
                      id="student-display-name"
                      name="full_name"
                      type="text"
                      autoComplete="name"
                      maxLength={100}
                      value={nameDraft}
                      onChange={(event) => setNameDraft(event.target.value)}
                      required
                    />
                    <button type="submit" disabled={isSaving}>
                      {isSaving ? "Saving…" : "Save name"}
                    </button>
                  </div>
                  {saveMessage && (
                    <p className="student-form-message" role="status">{saveMessage}</p>
                  )}
                  <small>
                    Only your existing profile name can be changed here. Email and password remain managed by sign-in.
                  </small>
                </form>
              </section>
            )}

            <section className="student-panel" aria-labelledby="account-information-heading">
              <div className="student-panel-heading">
                <div>
                  <p className="dashboard-eyebrow dashboard-eyebrow-light">ACCOUNT</p>
                  <h2 id="account-information-heading">Account information</h2>
                </div>
              </div>
              <dl className="student-account-details">
                <div>
                  <dt>Email address</dt>
                  <dd>{email || "Not available"}</dd>
                </div>
                <div>
                  <dt>Account type</dt>
                  <dd>
                    {profile?.role
                      ? profile.role === "admin"
                        ? "Administrator"
                        : "Student"
                      : "Not available"}
                  </dd>
                </div>
                <div>
                  <dt>Account created</dt>
                  <dd>
                    {user?.created_at
                      ? new Date(user.created_at).toLocaleDateString()
                      : "Not available"}
                  </dd>
                </div>
              </dl>
            </section>

            {summary && (
              <>
                <section className="student-metric-grid student-profile-metrics" aria-label="Learning summary">
                  <article className="student-metric-card">
                    <span>Overall progress</span>
                    <strong>
                      {summary.overallProgressPercent === null
                        ? "—"
                        : `${summary.overallProgressPercent}%`}
                    </strong>
                  </article>
                  <article className="student-metric-card">
                    <span>Completed lessons</span>
                    <strong>
                      {summary.completedLessons} / {summary.totalPublishedLessons}
                    </strong>
                  </article>
                  <article className="student-metric-card">
                    <span>Certificates earned</span>
                    <strong>{summary.earnedCertificates.length}</strong>
                  </article>
                </section>

                <section className="student-panel" aria-labelledby="enrolled-courses-heading">
                  <div className="student-panel-heading">
                    <div>
                      <p className="dashboard-eyebrow dashboard-eyebrow-light">LEARNING</p>
                      <h2 id="enrolled-courses-heading">Courses with learning activity</h2>
                    </div>
                    <Link href="/dashboard#courses">Course catalog →</Link>
                  </div>
                  <p className="student-page-note">
                    The current database does not store separate enrollment records. These courses are based only on tracked lesson activity.
                  </p>
                  {summary.coursesWithActivity.length ? (
                    <ul className="student-activity-courses">
                      {summary.coursesWithActivity.map((course) => (
                        <li key={course.id}>
                          <Link href={`/course?slug=${encodeURIComponent(course.slug)}`}>
                            <span>{course.title}</span>
                            <small>
                              {course.status === "completed"
                                ? "Completed"
                                : `${course.progressPercent}% complete`}
                            </small>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="student-page-empty">
                      No lesson activity is recorded yet.
                    </p>
                  )}
                </section>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
