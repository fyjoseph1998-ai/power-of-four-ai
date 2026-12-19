"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { parseYouTubeUrl } from "@/lib/learning/youtube";
import AiAssistant from "@/components/ai-assistant";
import {
  Assessment,
  AssessmentQuestion,
  LanguageCode,
  LearningModule,
  Lesson,
  LessonMedia,
  LessonProgress,
  LessonSection,
  supportedLanguages,
} from "@/lib/learning/types";

interface LessonDetails {
  lesson: Lesson;
  module: LearningModule;
  course: { id: string; slug: string; title: string };
  sections: LessonSection[];
  progress: LessonProgress;
  assessments: Assessment[];
  siblings: Lesson[];
  translation: { title: string; summary: string; narration_transcript: string } | null;
  translatedSections: Array<{ section_id: string; title: string; content: string }>;
  availableLanguages: LanguageCode[];
}

interface AnswerFeedback {
  selectedIndex: number;
  isCorrect: boolean;
  feedback: string;
}

function getVimeoEmbedUrl(rawUrl: string) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (host === "vimeo.com" || host === "www.vimeo.com") {
      const vimeoId = url.pathname.match(/^\/(\d+)\/?$/)?.[1];
      if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}`;
    }
    if (host === "player.vimeo.com") {
      const vimeoId = url.pathname.match(/^\/video\/(\d+)\/?$/)?.[1];
      if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}`;
    }
  } catch {
    return null;
  }
  return null;
}

function AssessmentPlayer({
  assessmentId,
  requestedLanguage,
}: {
  assessmentId: string;
  requestedLanguage: LanguageCode;
}) {
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerFeedback>>({});
  const [finalScore, setFinalScore] = useState<{
    score: number;
    max_score: number;
    score_percent: number;
    passed: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function loadAssessment() {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("assessments")
        .select("id, assessment_type, lesson_id, section_id, module_id, course_id, title, expected_question_count, pass_percent, is_published")
        .eq("id", assessmentId)
        .eq("is_published", true)
        .maybeSingle();

      if (!active) return;
      if (error) {
        setErrorMessage(`Assessment information could not be loaded: ${error.message}`);
      } else if (data) {
        setAssessment(data as Assessment);
      } else {
        setErrorMessage("This assessment is not published.");
      }
      setLoading(false);
    }
    void loadAssessment();
    return () => {
      active = false;
    };
  }, [assessmentId]);

  async function startAssessment() {
    if (!assessment) return;
    setWorking(true);
    setErrorMessage("");
    const supabase = createClient();
    const { data: attempt, error: startError } = await supabase.rpc(
      "start_assessment",
      { p_assessment_id: assessment.id }
    );
    if (startError || !attempt) {
      setErrorMessage(`The assessment could not be started: ${startError?.message || "No attempt was returned."}`);
      setWorking(false);
      return;
    }

    const { data: questionRows, error: questionsError } = await supabase
      .from("assessment_questions")
      .select("id, assessment_id, prompt, options, sort_order")
      .eq("assessment_id", assessment.id)
      .order("sort_order");
    if (questionsError) {
      setErrorMessage(`Assessment questions could not be loaded: ${questionsError.message}`);
      setWorking(false);
      return;
    }
    if (!questionRows || questionRows.length !== assessment.expected_question_count) {
      setErrorMessage("This assessment is incomplete and cannot be started yet.");
      setWorking(false);
      return;
    }
    let localizedQuestions = questionRows as AssessmentQuestion[];
    if (requestedLanguage !== "en") {
      const { data: translations, error: translationError } = await supabase
        .from("assessment_question_localizations")
        .select("question_id, prompt, options, translation_status")
        .in("question_id", localizedQuestions.map((item) => item.id))
        .eq("language_code", requestedLanguage)
        .eq("translation_status", "published");
      if (translationError) {
        setErrorMessage(`Assessment translations could not be loaded: ${translationError.message}`);
        setWorking(false);
        return;
      }
      if (!translations || translations.length !== localizedQuestions.length) {
        setErrorMessage("This assessment is not fully translated and cannot be started in the selected language.");
        setWorking(false);
        return;
      }
      const translationByQuestion = new Map(translations.map((item) => [item.question_id, item]));
      localizedQuestions = localizedQuestions.map((item) => {
        const translation = translationByQuestion.get(item.id);
        return translation
          ? { ...item, prompt: translation.prompt, options: translation.options as string[] }
          : item;
      });
    }

    setAttemptId(attempt as string);
    setQuestions(localizedQuestions);
    setCurrentIndex(0);
    setAnswers({});
    setFinalScore(null);
    setWorking(false);
  }

  async function answerQuestion(question: AssessmentQuestion, selectedIndex: number) {
    if (!attemptId || working) return;
    setWorking(true);
    setErrorMessage("");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("answer_assessment_question", {
      p_attempt_id: attemptId,
      p_question_id: question.id,
      p_selected_option_index: selectedIndex,
      p_language_code: requestedLanguage,
    });
    if (error) {
      setErrorMessage(`Your answer could not be saved: ${error.message}`);
      setWorking(false);
      return;
    }

    const result = Array.isArray(data) ? data[0] : data;
    if (!result) {
      setErrorMessage("The answer was saved, but feedback was not returned.");
      setWorking(false);
      return;
    }
    setAnswers((current) => ({
      ...current,
      [question.id]: {
        selectedIndex,
        isCorrect: Boolean(result.is_correct),
        feedback: String(result.feedback || ""),
      },
    }));
    setWorking(false);
  }

  async function submitAssessment() {
    if (!attemptId || !assessment || Object.keys(answers).length !== questions.length) {
      setErrorMessage("Answer every question before submitting.");
      return;
    }
    setWorking(true);
    setErrorMessage("");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("submit_assessment", {
      p_attempt_id: attemptId,
    });
    if (error) {
      setErrorMessage(`Your score could not be saved: ${error.message}`);
      setWorking(false);
      return;
    }
    const score = Array.isArray(data) ? data[0] : data;
    if (!score) {
      setErrorMessage("The score was saved, but a result was not returned.");
      setWorking(false);
      return;
    }
    setFinalScore({
      score: Number(score.score),
      max_score: Number(score.max_score),
      score_percent: Number(score.score_percent),
      passed: Boolean(score.passed),
    });
    setWorking(false);
  }

  const question = questions[currentIndex];
  const answer = question ? answers[question.id] : undefined;
  const isFinalExam = assessment?.assessment_type === "final_exam";

  return (
    <section className="assessment-card" aria-labelledby={`assessment-${assessmentId}`}>
      {loading ? (
        <p role="status">Loading assessment…</p>
      ) : (
        <>
          <p className="learning-eyebrow">
            {isFinalExam ? "FINAL EXAM" : assessment?.assessment_type.replace("_", " ").toUpperCase()}
          </p>
          <h2 id={`assessment-${assessmentId}`}>{assessment?.title || "Assessment"}</h2>
          {isFinalExam && (
            <p className="assessment-threshold">70 questions. You need at least 55 correct answers to pass.</p>
          )}
          {finalScore ? (
            <div className={`assessment-result ${finalScore.passed ? "is-passed" : "is-failed"}`} role="status">
              <strong>{finalScore.passed ? "Passed" : "Not passed yet"}</strong>
              <span>{finalScore.score} / {finalScore.max_score} correct ({finalScore.score_percent}%)</span>
              {isFinalExam && <span>{finalScore.passed ? "You met the 55-answer requirement." : "Review the course and try another attempt."}</span>}
            </div>
          ) : !attemptId ? (
            <button type="button" className="learning-primary-button" onClick={startAssessment} disabled={!assessment || working}>
              {working ? "Starting…" : "Start assessment"}
            </button>
          ) : question ? (
            <>
              <div className="assessment-question-meta">
                Question {currentIndex + 1} of {questions.length}
              </div>
              <h3 className="assessment-question">{question.prompt}</h3>
              <fieldset className="assessment-options">
                <legend className="learning-visually-hidden">Choose one answer</legend>
                {question.options.map((option, optionIndex) => (
                  <label
                    className={`assessment-option ${answer?.selectedIndex === optionIndex ? "is-selected" : ""}`}
                    key={`${question.id}-${optionIndex}`}
                  >
                    <input
                      type="radio"
                      name={`answer-${question.id}`}
                      value={optionIndex}
                      checked={answer?.selectedIndex === optionIndex}
                      disabled={working}
                      onChange={() => void answerQuestion(question, optionIndex)}
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </fieldset>
              {answer && !isFinalExam && (
                <p className={`assessment-feedback ${answer.isCorrect ? "is-correct" : "is-incorrect"}`} role="status">
                  <strong>{answer.isCorrect ? "Correct." : "Not quite."}</strong> {answer.feedback}
                </p>
              )}
              {errorMessage && <p className="learning-error" role="alert">{errorMessage}</p>}
              <div className="assessment-controls">
                <button type="button" className="learning-secondary-button" onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))} disabled={currentIndex === 0 || working}>
                  Previous
                </button>
                {currentIndex < questions.length - 1 ? (
                  <button type="button" className="learning-primary-button" onClick={() => setCurrentIndex((index) => index + 1)} disabled={!answer || working}>
                    Next question
                  </button>
                ) : (
                  <button type="button" className="learning-primary-button" onClick={() => void submitAssessment()} disabled={!answer || working}>
                    {working ? "Submitting…" : "Submit assessment"}
                  </button>
                )}
              </div>
            </>
          ) : null}
          {!attemptId && errorMessage && <p className="learning-error" role="alert">{errorMessage}</p>}
        </>
      )}
    </section>
  );
}

function LessonContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const lessonId = searchParams.get("id");
  const assessmentId = searchParams.get("assessment");
  const requestedLanguage = (searchParams.get("lang") || "en") as LanguageCode;
  const [language, setLanguage] = useState<LanguageCode>(requestedLanguage);
  const [details, setDetails] = useState<LessonDetails | null>(null);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const recordedLessonId = useRef<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingComplete, setSavingComplete] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [completeMessage, setCompleteMessage] = useState("");
  const [youtubeEmbedErrorUrl, setYoutubeEmbedErrorUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadLesson() {
      setLoading(true);
      setErrorMessage("");
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) {
        if (active) {
          setErrorMessage(`Sign-in could not be verified: ${authError.message}`);
          setLoading(false);
        }
        return;
      }
      if (!authData.user) {
        router.replace("/login");
        return;
      }

      if (assessmentId) {
        if (active) setLoading(false);
        return;
      }
      if (!lessonId) {
        if (active) {
          setErrorMessage("Choose a lesson from the course page.");
          setLoading(false);
        }
        return;
      }

      const { data: lessonData, error: lessonError } = await supabase
        .from("lessons")
        .select("id, module_id, slug, title, summary, is_published, sort_order")
        .eq("id", lessonId)
        .eq("is_published", true)
        .maybeSingle();
      if (lessonError || !lessonData) {
        if (active) {
          setErrorMessage(
            lessonError
              ? `Lesson could not be loaded. Apply the approved learning-schema migration first. Details: ${lessonError.message}`
              : "This lesson is unavailable or not published."
          );
          setLoading(false);
        }
        return;
      }

      const lesson = lessonData as Lesson;
      const { data: moduleData, error: moduleError } = await supabase
        .from("modules")
        .select("id, course_id, slug, title, description, is_published, sort_order")
        .eq("id", lesson.module_id)
        .eq("is_published", true)
        .maybeSingle();
      if (moduleError || !moduleData) {
        if (active) {
          setErrorMessage(`The lesson module could not be loaded: ${moduleError?.message || "Not published."}`);
          setLoading(false);
        }
        return;
      }

      const module = moduleData as LearningModule;
      const [
        { data: courseData, error: courseError },
        { data: sections, error: sectionsError },
        { data: assessments, error: assessmentsError },
        { data: siblings, error: siblingsError },
        { data: languageRows, error: languageError },
      ] = await Promise.all([
        supabase
          .from("courses")
          .select("id, slug, title")
          .eq("id", module.course_id)
          .eq("is_published", true)
          .maybeSingle(),
        supabase
          .from("lesson_sections")
          .select("id, lesson_id, section_type, title, content, sort_order")
          .eq("lesson_id", lesson.id)
          .order("sort_order"),
        supabase
          .from("assessments")
          .select("id, assessment_type, lesson_id, section_id, module_id, course_id, title, expected_question_count, pass_percent, is_published")
          .eq("lesson_id", lesson.id)
          .eq("is_published", true),
        supabase
          .from("lessons")
          .select("id, module_id, slug, title, summary, is_published, sort_order")
          .eq("module_id", module.id)
          .eq("is_published", true)
          .order("sort_order"),
        supabase
          .from("course_localizations")
          .select("language_code")
          .eq("course_id", module.course_id)
          .eq("translation_status", "published"),
      ]);

      const secondaryError = courseError || sectionsError || assessmentsError || siblingsError || languageError;
      if (secondaryError || !courseData) {
        if (active) {
          setErrorMessage(`Lesson content could not be loaded: ${secondaryError?.message || "Course unavailable."}`);
          setLoading(false);
        }
        return;
      }

      const availableLanguages = (languageRows || [])
        .map((row) => row.language_code as LanguageCode)
        .filter((code) => supportedLanguages.some((item) => item.code === code));
      const resolvedLanguage = availableLanguages.includes(language) ? language : "en";
      const progressPromise = recordedLessonId.current === lesson.id
        ? supabase
            .from("lesson_progress")
            .select("lesson_id, first_started_at, last_opened_at, completed_at, open_count")
            .eq("lesson_id", lesson.id)
            .maybeSingle()
        : supabase.rpc("record_lesson_open", { p_lesson_id: lesson.id });
      const [{ data: progressData, error: progressError }, { data: translationData, error: translationError }, { data: sectionTranslationData, error: sectionTranslationError }, { data: mediaData, error: mediaError }] =
        await Promise.all([
          progressPromise,
          supabase
            .from("lesson_localizations")
            .select("title, summary, narration_transcript")
            .eq("lesson_id", lesson.id)
            .eq("language_code", resolvedLanguage)
            .eq("translation_status", "published")
            .maybeSingle(),
          supabase
            .from("lesson_section_localizations")
            .select("section_id, title, content")
            .in("section_id", ((sections || []) as LessonSection[]).map((section) => section.id))
            .eq("language_code", resolvedLanguage)
            .eq("translation_status", "published"),
          supabase
            .from("lesson_media")
            .select("id, lesson_id, media_kind, language_code, source_kind, external_url, storage_bucket_id, storage_path, is_published")
            .eq("lesson_id", lesson.id)
            .eq("language_code", resolvedLanguage)
            .eq("is_published", true),
        ]);

      const loadError = progressError || translationError || sectionTranslationError || mediaError;
      if (loadError) {
        if (active) {
          setErrorMessage(`Lesson progress or media could not be loaded: ${loadError.message}`);
          setLoading(false);
        }
        return;
      }

      const resolvedMedia: Record<string, string> = {};
      for (const media of (mediaData || []) as LessonMedia[]) {
        let url: string | null = media.external_url;
        if (media.source_kind === "storage" && media.storage_bucket_id && media.storage_path) {
          const { data: signedUrl, error: storageError } = await supabase.storage
            .from(media.storage_bucket_id)
            .createSignedUrl(media.storage_path, 60 * 60);
          if (storageError) {
            if (active) {
              setErrorMessage(`A lesson media file could not be opened: ${storageError.message}`);
              setLoading(false);
            }
            return;
          }
          url = signedUrl.signedUrl;
        }
        if (url && /^https:\/\//i.test(url)) resolvedMedia[media.media_kind] = url;
      }

      const progress = (progressData || null) as LessonProgress | null;
      if (!progress) {
        if (active) {
          setErrorMessage("The lesson opened, but its start record was not returned.");
          setLoading(false);
        }
        return;
      }
      recordedLessonId.current = lesson.id;

      if (active) {
        setDetails({
          lesson,
          module,
          course: courseData,
          sections: (sections || []) as LessonSection[],
          progress,
          assessments: (assessments || []) as Assessment[],
          siblings: (siblings || []) as Lesson[],
          translation: translationData,
          translatedSections: sectionTranslationData || [],
          availableLanguages,
        });
        setMediaUrls(resolvedMedia);
        setLanguage(resolvedLanguage);
        setLoading(false);
      }
    }

    void loadLesson();
    return () => {
      active = false;
    };
  }, [assessmentId, language, lessonId, router]);

  const sectionTexts = useMemo(() => {
    const byId = new Map((details?.translatedSections || []).map((item) => [item.section_id, item]));
    return (details?.sections || []).map((section) => {
      const translation = byId.get(section.id);
      return {
        ...section,
        title: translation?.title || section.title,
        content: translation?.content || section.content,
      };
    });
  }, [details]);

  const currentSiblingIndex = details?.siblings.findIndex(
    (item) => item.id === details.lesson.id
  ) ?? -1;
  const previousLesson = currentSiblingIndex > 0
    ? details?.siblings[currentSiblingIndex - 1]
    : undefined;
  const nextLesson = details && currentSiblingIndex >= 0
    ? details.siblings[currentSiblingIndex + 1]
    : undefined;
  const youtubeUrl = mediaUrls.video ? parseYouTubeUrl(mediaUrls.video) : null;
  const youtubeVideo = youtubeUrl?.kind === "valid" ? youtubeUrl : null;
  const invalidYoutubeUrl = youtubeUrl?.kind === "invalid";
  const videoEmbedUrl = youtubeVideo?.embedUrl
    || (mediaUrls.video ? getVimeoEmbedUrl(mediaUrls.video) : null);
  const youtubeEmbedFailed = Boolean(
    youtubeVideo && youtubeEmbedErrorUrl === mediaUrls.video
  );

  async function markComplete() {
    if (!details) return;
    setSavingComplete(true);
    setCompleteMessage("");
    setErrorMessage("");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("complete_lesson", {
      p_lesson_id: details.lesson.id,
    });
    if (error) {
      setErrorMessage(`Lesson completion could not be saved: ${error.message}`);
      setSavingComplete(false);
      return;
    }
    if (!data) {
      setErrorMessage("The completion request returned no progress record.");
      setSavingComplete(false);
      return;
    }
    setDetails((current) => current
      ? { ...current, progress: data as LessonProgress }
      : current);
    setCompleteMessage("Lesson completed. Your progress is saved.");
    setSavingComplete(false);
  }

  if (assessmentId) {
    return (
      <main className="learning-page">
        <header className="learning-header">
          <Link href="/dashboard" className="learning-back">← Dashboard</Link>
          <span className="learning-brand">POWER OF FOUR AI</span>
          <span />
        </header>
        <div className="learning-container">
          {loading ? <p role="status">Loading assessment…</p> : errorMessage ? (
            <p className="learning-error" role="alert">{errorMessage}</p>
          ) : (
            <AssessmentPlayer assessmentId={assessmentId} requestedLanguage={requestedLanguage} />
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="learning-page">
      <header className="learning-header">
        <Link href={`/course?slug=${details?.course.slug || ""}`} className="learning-back">← Course lessons</Link>
        <span className="learning-brand">POWER OF FOUR AI</span>
        <label className="learning-language">
          Language
          <select
            value={language}
            onChange={(event) => {
              const nextLanguage = event.target.value as LanguageCode;
              router.replace(`/lesson?id=${lessonId}&lang=${nextLanguage}`);
              setLanguage(nextLanguage);
            }}
            disabled={!details?.availableLanguages.length}
          >
            {supportedLanguages
              .filter((item) => details?.availableLanguages.includes(item.code))
              .map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
        </label>
      </header>

      <div className="learning-container">
        {loading ? (
          <p className="learning-status" role="status">Opening lesson and saving your start time…</p>
        ) : errorMessage && !details ? (
          <section className="learning-empty" role="alert">
            <h1>Lesson unavailable</h1>
            <p>{errorMessage}</p>
            <Link href="/dashboard" className="learning-primary-link">Return to dashboard</Link>
          </section>
        ) : details ? (
          <>
            <section className="lesson-heading">
              <p className="learning-eyebrow">{details.course.title} · {details.module.title}</p>
              <h1>{details.translation?.title || details.lesson.title}</h1>
              <p>{details.translation?.summary || details.lesson.summary}</p>
              <span className={`lesson-status-chip ${details.progress.completed_at ? "is-complete" : ""}`}>
                {details.progress.completed_at ? "Completed" : "Started"}
              </span>
            </section>

            <section className="lesson-media-card" aria-label="Lesson video and narration">
              {invalidYoutubeUrl ? (
                <div className="lesson-media-placeholder" role="alert">
                  <strong>YouTube video unavailable</strong>
                  <small>This lesson has an invalid or unsupported YouTube link. Ask an administrator to replace it with a valid watch, youtu.be, or embed URL.</small>
                </div>
              ) : videoEmbedUrl ? (
                <>
                  <iframe
                    className="lesson-video"
                    src={videoEmbedUrl}
                    title={`Video lesson: ${details.translation?.title || details.lesson.title}`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    onError={youtubeVideo ? () => setYoutubeEmbedErrorUrl(mediaUrls.video || null) : undefined}
                  />
                  {youtubeVideo && (
                    <p className={`lesson-media-note lesson-youtube-help${youtubeEmbedFailed ? " is-error" : ""}`} role={youtubeEmbedFailed ? "alert" : undefined}>
                      {youtubeEmbedFailed
                        ? "The embedded video could not be loaded. It may be unavailable or embedding may be disabled."
                        : "If YouTube reports that this video is unavailable or embedding is disabled, open it on YouTube or ask an administrator for another video."}{" "}
                      <a href={youtubeVideo.watchUrl} target="_blank" rel="noopener noreferrer">Open on YouTube</a>
                    </p>
                  )}
                </>
              ) : mediaUrls.video ? (
                <video className="lesson-video" controls playsInline preload="metadata">
                  <source src={mediaUrls.video} />
                  {mediaUrls.subtitle && (
                    <track kind="subtitles" src={mediaUrls.subtitle} srcLang={language} label={supportedLanguages.find((item) => item.code === language)?.label || language} default />
                  )}
                  Your browser does not support video playback.
                </video>
              ) : (
                <div className="lesson-media-placeholder">
                  <span aria-hidden="true">▶</span>
                  <strong>Video not uploaded yet</strong>
                  <small>An administrator can add a video when an approved lesson recording is available.</small>
                </div>
              )}
              {mediaUrls.audio ? (
                <div className="lesson-audio-player">
                  <span aria-hidden="true">♫</span>
                  <div>
                    <strong>Audio narration</strong>
                    <audio controls preload="metadata" src={mediaUrls.audio}>
                      Your browser does not support audio playback.
                    </audio>
                  </div>
                </div>
              ) : (
                <p className="lesson-media-note">Audio narration file not uploaded yet. The lesson transcript is available below.</p>
              )}
              {details.translation?.narration_transcript && (
                <details className="lesson-transcript">
                  <summary>Read the narration transcript</summary>
                  <p>{details.translation.narration_transcript}</p>
                </details>
              )}
            </section>

            <div className="lesson-content-grid">
              <article className="lesson-sections">
                <div className="lesson-section-list">
                  {sectionTexts.map((section) => (
                    <section className="lesson-section" key={section.id}>
                      <p className="learning-eyebrow">{section.section_type.replace("_", " ")}</p>
                      <h2>{section.title}</h2>
                      <div className="lesson-section-content">{section.content}</div>
                    </section>
                  ))}
                </div>
                <div className="lesson-assessments">
                  {details.assessments
                    .filter((item) => item.assessment_type === "lesson_check" || item.assessment_type === "lesson_quiz")
                    .map((assessment) => (
                      <AssessmentPlayer
                        key={assessment.id}
                        assessmentId={assessment.id}
                        requestedLanguage={language}
                      />
                    ))}
                </div>
              </article>
              <aside className="lesson-aside">
                <section className="lesson-aside-card">
                  <p className="learning-eyebrow">YOUR PROGRESS</p>
                  <h2>{details.progress.completed_at ? "Lesson completed" : "Lesson started"}</h2>
                  <p>Opened {details.progress.open_count} {details.progress.open_count === 1 ? "time" : "times"}.</p>
                  <button
                    type="button"
                    className="learning-primary-button"
                    onClick={() => void markComplete()}
                    disabled={savingComplete || Boolean(details.progress.completed_at)}
                  >
                    {details.progress.completed_at ? "Completed" : savingComplete ? "Saving…" : "Mark as complete"}
                  </button>
                  {completeMessage && <p className="learning-success" role="status">{completeMessage}</p>}
                </section>
                <section className="lesson-aside-card lesson-assistant-card">
                  <p className="learning-eyebrow">NEED HELP?</p>
                  <h2>AI Assistant</h2>
                  <AiAssistant
                    className="learning-secondary-button"
                    lessonId={details.lesson.id}
                    language={language}
                  >
                    Ask about this lesson
                  </AiAssistant>
                </section>
              </aside>
            </div>

            {errorMessage && <p className="learning-error" role="alert">{errorMessage}</p>}
            <nav className="lesson-navigation" aria-label="Lesson navigation">
              {previousLesson ? (
                <Link className="learning-secondary-link" href={`/lesson?id=${previousLesson.id}&lang=${language}`}>← Previous lesson</Link>
              ) : <span />}
              {nextLesson ? (
                <Link className="learning-primary-link" href={`/lesson?id=${nextLesson.id}&lang=${language}`}>Next lesson →</Link>
              ) : <Link className="learning-primary-link" href={`/course?slug=${details.course.slug}`}>Back to course →</Link>}
            </nav>
          </>
        ) : null}
      </div>
    </main>
  );
}

export default function LessonPage() {
  return (
    <Suspense fallback={<main className="learning-page"><p className="learning-status">Loading lesson…</p></main>}>
      <LessonContent />
    </Suspense>
  );
}
