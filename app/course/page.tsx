"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Assessment,
  Course,
  LanguageCode,
  LearningModule,
  Lesson,
  LessonProgress,
  supportedLanguages,
} from "@/lib/learning/types";

interface CourseModule extends LearningModule {
  lessons: Array<Lesson & { progress?: LessonProgress }>;
  quiz?: Assessment;
}

interface CourseCertificateRequest {
  id: string;
  status: string;
  certificate_storage_path: string | null;
  issued_payment_id?: string | null;
}

function CourseContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = searchParams.get("slug");
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [course, setCourse] = useState<Course | null>(null);
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [finalExam, setFinalExam] = useState<Assessment | null>(null);
  const [finalExamPassed, setFinalExamPassed] = useState(false);
  const [certificateRequest, setCertificateRequest] = useState<CourseCertificateRequest | null>(null);
  const [certificateUrl, setCertificateUrl] = useState("");
  const [certificateMessage, setCertificateMessage] = useState("");
  const [requestingCertificate, setRequestingCertificate] = useState(false);
  const [availableLanguages, setAvailableLanguages] = useState<LanguageCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadCourse() {
      setLoading(true);
      setErrorMessage("");
      const supabase = createClient();
      const { data: userData, error: authError } = await supabase.auth.getUser();

      if (authError) {
        if (active) setErrorMessage(`Sign-in could not be verified: ${authError.message}`);
        setLoading(false);
        return;
      }
      if (!userData.user) {
        router.replace("/login");
        return;
      }
      if (!slug) {
        if (active) {
          setErrorMessage("Choose a course from your dashboard to open its curriculum.");
          setLoading(false);
        }
        return;
      }

      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("id, category_id, slug, title, description, is_published, certificate_completion_percent")
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();

      if (courseError) {
        if (active) {
          setErrorMessage(
            `The course catalog is unavailable. Apply the approved learning-schema migration first. Details: ${courseError.message}`
          );
          setLoading(false);
        }
        return;
      }
      if (!courseData) {
        if (active) {
          setCourse(null);
          setModules([]);
          setErrorMessage("This course is not published yet. It will appear here after its content is complete and approved.");
          setLoading(false);
        }
        return;
      }

      const typedCourse: Course = courseData;
      const [
        { data: courseTranslations, error: courseTranslationError },
        { data: moduleRows, error: moduleError },
      ] = await Promise.all([
        supabase
          .from("course_localizations")
          .select("language_code, title, description")
          .eq("course_id", typedCourse.id)
          .eq("translation_status", "published"),
        supabase
          .from("modules")
          .select("id, course_id, slug, title, description, is_published, sort_order")
          .eq("course_id", typedCourse.id)
          .eq("is_published", true)
          .order("sort_order"),
      ]);

      if (courseTranslationError || moduleError) {
        if (active) {
          setErrorMessage(
            `Course content could not be loaded: ${(courseTranslationError || moduleError)?.message}`
          );
          setLoading(false);
        }
        return;
      }

      const translationRows = courseTranslations || [];
      const languageCodes = translationRows
        .map((row) => row.language_code as LanguageCode)
        .filter((code) => supportedLanguages.some((item) => item.code === code));
      const resolvedLanguage = languageCodes.includes(language) ? language : "en";
      const moduleList: LearningModule[] = moduleRows || [];
      const moduleIds = moduleList.map((item) => item.id);

      const [{ data: lessonRows, error: lessonError }, { data: quizRows, error: quizError }, { data: examRow, error: examError }] =
        await Promise.all([
          moduleIds.length
            ? supabase
                .from("lessons")
                .select("id, module_id, slug, title, summary, is_published, sort_order")
                .in("module_id", moduleIds)
                .eq("is_published", true)
                .order("sort_order")
            : Promise.resolve({ data: [], error: null }),
          moduleIds.length
            ? supabase
                .from("assessments")
                .select("id, assessment_type, lesson_id, section_id, module_id, course_id, title, expected_question_count, pass_percent, is_published")
                .in("module_id", moduleIds)
                .eq("assessment_type", "module_quiz")
                .eq("is_published", true)
            : Promise.resolve({ data: [], error: null }),
          supabase
            .from("assessments")
            .select("id, assessment_type, lesson_id, section_id, module_id, course_id, title, expected_question_count, pass_percent, is_published")
            .eq("course_id", typedCourse.id)
            .eq("assessment_type", "final_exam")
            .eq("is_published", true)
            .maybeSingle(),
        ]);

      if (lessonError || quizError || examError) {
        if (active) {
          setErrorMessage(`Course lessons could not be loaded: ${(lessonError || quizError || examError)?.message}`);
          setLoading(false);
        }
        return;
      }

      const lessons: Lesson[] = lessonRows || [];
      const lessonIds = lessons.map((item) => item.id);
      const [
        { data: progressRows, error: progressError },
        { data: lessonTranslations, error: lessonTranslationError },
        { data: moduleTranslations, error: moduleTranslationError },
        { data: finalAttempt, error: finalAttemptError },
        { data: certificateRow, error: certificateError },
      ] =
        await Promise.all([
          lessonIds.length
            ? supabase
                .from("lesson_progress")
                .select("lesson_id, first_started_at, last_opened_at, completed_at, open_count")
                .in("lesson_id", lessonIds)
            : Promise.resolve({ data: [], error: null }),
          lessonIds.length
            ? supabase
                .from("lesson_localizations")
                .select("lesson_id, language_code, title, summary")
                .in("lesson_id", lessonIds)
                .eq("language_code", resolvedLanguage)
                .eq("translation_status", "published")
            : Promise.resolve({ data: [], error: null }),
          moduleIds.length
            ? supabase
                .from("module_localizations")
                .select("module_id, language_code, title, description")
                .in("module_id", moduleIds)
                .eq("language_code", resolvedLanguage)
                .eq("translation_status", "published")
            : Promise.resolve({ data: [], error: null }),
          examRow
            ? supabase
                .from("assessment_attempts")
                .select("id, passed, submitted_at")
                .eq("assessment_id", examRow.id)
                .eq("status", "submitted")
                .order("submitted_at", { ascending: false })
                .limit(1)
                .maybeSingle()
            : Promise.resolve({ data: null, error: null }),
          supabase
            .from("certificate_requests")
            .select("id, status, certificate_storage_path, issued_payment_id")
            .eq("course_id", typedCourse.id)
            .maybeSingle(),
        ]);

      if (progressError || lessonTranslationError || moduleTranslationError || finalAttemptError || certificateError) {
        if (active) {
          setErrorMessage(
            `Student progress, exam results, or translations could not be loaded: ${(progressError || lessonTranslationError || moduleTranslationError || finalAttemptError || certificateError)?.message}`
          );
          setLoading(false);
        }
        return;
      }

      const progressByLesson = new Map(
        ((progressRows || []) as LessonProgress[]).map((row) => [row.lesson_id, row])
      );
      const lessonTextById = new Map(
        (lessonTranslations || []).map((row) => [row.lesson_id, row])
      );
      const moduleTextById = new Map(
        (moduleTranslations || []).map((row) => [row.module_id, row])
      );
      const quizByModule = new Map(
        ((quizRows || []) as Assessment[]).map((quiz) => [quiz.module_id, quiz])
      );
      const resolvedModules: CourseModule[] = moduleList.map((module) => {
        const translation = moduleTextById.get(module.id);
        return {
          ...module,
          title: translation?.title || module.title,
          description: translation?.description || module.description,
          lessons: lessons
            .filter((lesson) => lesson.module_id === module.id)
            .map((lesson) => {
              const lessonTranslation = lessonTextById.get(lesson.id);
              return {
                ...lesson,
                title: lessonTranslation?.title || lesson.title,
                summary: lessonTranslation?.summary || lesson.summary,
                progress: progressByLesson.get(lesson.id),
              };
            }),
          quiz: quizByModule.get(module.id),
        };
      });
      const certificate = certificateRow as CourseCertificateRequest | null;
      let signedCertificateUrl = "";
      let issuedPaymentIsPaid = false;
      if (certificate?.issued_payment_id) {
        const { data: issuedPayment, error: paymentError } = await supabase
          .from("certificate_payments")
          .select("status")
          .eq("id", certificate.issued_payment_id)
          .maybeSingle();
        if (paymentError) {
          if (active) {
            setErrorMessage(`Certificate payment status could not be checked: ${paymentError.message}`);
            setLoading(false);
          }
          return;
        }
        issuedPaymentIsPaid = issuedPayment?.status === "paid";
      }
      if (certificate?.certificate_storage_path && certificate.status === "approved" && issuedPaymentIsPaid) {
        const { data: signedFile, error: signedFileError } = await supabase.storage
          .from("certificate-files")
          .createSignedUrl(certificate.certificate_storage_path, 60 * 5);
        if (signedFileError) {
          if (active) {
            setErrorMessage(`The issued certificate could not be opened: ${signedFileError.message}`);
            setLoading(false);
          }
          return;
        }
        signedCertificateUrl = signedFile.signedUrl;
      }

      if (active) {
        const courseTranslation = translationRows.find(
          (row) => row.language_code === resolvedLanguage
        );
        setCourse({
          ...typedCourse,
          title: courseTranslation?.title || typedCourse.title,
          description: courseTranslation?.description || typedCourse.description,
        });
        setAvailableLanguages(languageCodes);
        setModules(resolvedModules);
        setFinalExam(examRow as Assessment | null);
        setFinalExamPassed(Boolean(finalAttempt?.passed));
        setCertificateRequest(certificate);
        setCertificateUrl(signedCertificateUrl);
        setLanguage(resolvedLanguage);
        setLoading(false);
      }
    }

    void loadCourse();
    return () => {
      active = false;
    };
  }, [language, router, slug]);

  const courseProgress = useMemo(() => {
    const lessons = modules.flatMap((item) => item.lessons);
    const completed = lessons.filter((item) => item.progress?.completed_at).length;
    return lessons.length ? Math.floor((completed / lessons.length) * 100) : 0;
  }, [modules]);
  const certificateCompletionRequirement = course?.certificate_completion_percent ?? 100;

  async function requestCertificate() {
    if (!course || !finalExam || !finalExamPassed || courseProgress < certificateCompletionRequirement) return;
    setRequestingCertificate(true);
    setCertificateMessage("");
    const supabase = createClient();
    const { data: requestId, error } = await supabase.rpc("request_certificate", { p_course_id: course.id });
    if (error) {
      setCertificateMessage(`Certificate request could not be saved: ${error.message}`);
      setRequestingCertificate(false);
      return;
    }
    if (!requestId) {
      setCertificateMessage("The certificate request returned no request ID.");
      setRequestingCertificate(false);
      return;
    }
    setCertificateRequest({
      id: requestId as string,
      status: "awaiting_payment",
      certificate_storage_path: null,
    });
    setCertificateMessage("Your request is saved. The $20 USD payment is pending; payment checkout is not connected yet.");
    setRequestingCertificate(false);
  }

  return (
    <main className="learning-page">
      <header className="learning-header">
        <Link href="/dashboard" className="learning-back">← Dashboard</Link>
        <span className="learning-brand">POWER OF FOUR AI</span>
        <label className="learning-language">
          Language
          <select
            value={language}
            onChange={(event) => setLanguage(event.target.value as LanguageCode)}
            disabled={!availableLanguages.length}
          >
            {supportedLanguages
              .filter((item) => availableLanguages.includes(item.code))
              .map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
        </label>
      </header>

      <div className="learning-container">
        {loading ? (
          <p className="learning-status" role="status">Loading course…</p>
        ) : errorMessage ? (
          <section className="learning-empty" role="status">
            <h1>Course unavailable</h1>
            <p>{errorMessage}</p>
            <Link href="/dashboard" className="learning-primary-link">Return to dashboard</Link>
          </section>
        ) : course ? (
          <>
            <section className="course-hero">
              <p className="learning-eyebrow">BEGINNER COURSE</p>
              <h1>{course.title}</h1>
              <p>{course.description}</p>
              <div className="course-progress-line">
                <span>Course progress</span>
                <strong>{courseProgress}%</strong>
                <div className="course-progress-track" aria-label={`${courseProgress}% complete`}>
                  <i style={{ width: `${courseProgress}%` }} />
                </div>
              </div>
            </section>

            {modules.map((module, index) => (
              <section className="course-module" key={module.id}>
                <div className="course-module-heading">
                  <span className="course-module-number">MODULE {String(index + 1).padStart(2, "0")}</span>
                  <h2>{module.title}</h2>
                  <p>{module.description}</p>
                </div>
                <ol className="course-lesson-list">
                  {module.lessons.map((lesson, lessonIndex) => {
                    const state = lesson.progress?.completed_at
                      ? "Completed"
                      : lesson.progress
                        ? "Started"
                        : "Not started";
                    return (
                      <li key={lesson.id}>
                        <Link href={`/lesson?id=${lesson.id}&lang=${language}`} className="course-lesson-link">
                          <span className="course-lesson-number">{String(lessonIndex + 1).padStart(2, "0")}</span>
                          <span className="course-lesson-copy">
                            <strong>{lesson.title}</strong>
                            <small>{lesson.summary}</small>
                          </span>
                          <span className={`course-lesson-state ${lesson.progress?.completed_at ? "is-complete" : ""}`}>
                            {state}
                          </span>
                          <span aria-hidden="true" className="course-lesson-arrow">→</span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
                {module.quiz && (
                  <Link
                    className="learning-quiz-link"
                    href={`/lesson?assessment=${module.quiz.id}&lang=${language}`}
                  >
                    Take {module.quiz.title} · {module.quiz.expected_question_count} questions
                  </Link>
                )}
              </section>
            ))}

            {finalExam && (
              <section className="final-exam-card">
                <p className="learning-eyebrow">COURSE COMPLETION</p>
                <h2>{finalExam.title}</h2>
                <p>70 questions · At least 55 correct answers are required to pass.</p>
                <Link
                  className="learning-primary-link"
                  href={`/lesson?assessment=${finalExam.id}&lang=${language}`}
                >
                  Start final exam
                </Link>
              </section>
            )}

            {finalExam && (
              <section className="certificate-card">
                <p className="learning-eyebrow">CERTIFICATE</p>
                <h2>Course certificate</h2>
                {certificateUrl ? (
                  <a className="learning-primary-link" href={certificateUrl} target="_blank" rel="noreferrer">Download issued certificate</a>
                ) : certificateRequest?.status === "awaiting_admin_review" ? (
                  <p>Your payment has been recorded. The request is waiting for administrator approval.</p>
                ) : certificateRequest?.status === "approved" ? (
                  <p>Your request is approved. The certificate file has not been issued yet.</p>
                ) : finalExamPassed && courseProgress >= certificateCompletionRequirement && (!certificateRequest || ["rejected", "refunded"].includes(certificateRequest.status)) ? (
                  <button type="button" className="learning-primary-button" onClick={() => void requestCertificate()} disabled={requestingCertificate}>
                    {requestingCertificate ? "Saving request…" : "Request certificate · $20 USD"}
                  </button>
                ) : (
                  <p>Pass the final exam and complete at least {certificateCompletionRequirement}% of course lessons to request a certificate. Payment and administrator approval are also required.</p>
                )}
                {certificateRequest?.status === "awaiting_payment" && (
                  <p>The $20 USD fee is pending. Secure payment checkout is not connected yet.</p>
                )}
                {certificateRequest?.status === "rejected" && (
                  <p>The previous request was rejected. Contact an administrator before requesting again.</p>
                )}
                {certificateRequest?.status === "refunded" && (
                  <p>The payment was refunded. You may submit a new request; any previously issued file remains unavailable until a new payment is approved and the certificate is reissued.</p>
                )}
                {certificateMessage && <p className="learning-error" role="status">{certificateMessage}</p>}
              </section>
            )}
          </>
        ) : null}
      </div>
    </main>
  );
}

export default function CoursePage() {
  return (
    <Suspense fallback={<main className="learning-page"><p className="learning-status">Loading course…</p></main>}>
      <CourseContent />
    </Suspense>
  );
}
