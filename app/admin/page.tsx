"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Assessment,
  Course,
  CourseCategory,
  LanguageCode,
  LearningModule,
  Lesson,
  LessonSection,
  supportedLanguages,
} from "@/lib/learning/types";
import { parseYouTubeUrl } from "@/lib/learning/youtube";

type AdminLessonSection = LessonSection;
interface AdminCertificateRequest {
  id: string;
  student_id: string | null;
  course_id: string;
  status: string;
  requested_at: string;
  certificate_storage_path: string | null;
  issued_payment_id: string | null;
  latest_payment_id: string | null;
  latest_payment_status: string | null;
}

const emptyCourse = {
  category_id: "",
  slug: "",
  title: "",
  description: "",
  certificate_completion_percent: 100,
  is_published: false,
};

const emptyModule = {
  course_id: "",
  slug: "",
  title: "",
  description: "",
  sort_order: 1,
  is_published: false,
};

const emptyLesson = {
  module_id: "",
  slug: "",
  title: "",
  summary: "",
  sort_order: 1,
  is_published: false,
};

const emptySection = {
  section_type: "explanation" as LessonSection["section_type"],
  title: "",
  content: "",
  sort_order: 1,
};

const emptyQuestion = {
  prompt: "",
  options: ["", "", ""],
  correct_option_index: 0,
  feedback: "",
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function AdminPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshToken, setRefreshToken] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [categories, setCategories] = useState<CourseCategory[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [modules, setModules] = useState<LearningModule[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [sections, setSections] = useState<AdminLessonSection[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [certificateRequests, setCertificateRequests] = useState<AdminCertificateRequest[]>([]);

  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedModuleId, setSelectedModuleId] = useState("");
  const [selectedLessonId, setSelectedLessonId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [selectedQuestionId, setSelectedQuestionId] = useState("");
  const [questions, setQuestions] = useState<Array<{ id: string; prompt: string; options: string[]; sort_order: number }>>([]);

  const [courseForm, setCourseForm] = useState(emptyCourse);
  const [moduleForm, setModuleForm] = useState(emptyModule);
  const [lessonForm, setLessonForm] = useState(emptyLesson);
  const [sectionForm, setSectionForm] = useState(emptySection);
  const [assessmentForm, setAssessmentForm] = useState({
    assessment_type: "lesson_quiz" as Assessment["assessment_type"],
    title: "",
    expected_question_count: 3,
    pass_percent: 70,
  });
  const [questionForm, setQuestionForm] = useState(emptyQuestion);
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [courseTranslation, setCourseTranslation] = useState({ title: "", description: "", status: "draft" });
  const [moduleTranslation, setModuleTranslation] = useState({ title: "", description: "", status: "draft" });
  const [lessonTranslation, setLessonTranslation] = useState({ title: "", summary: "", transcript: "", status: "draft" });
  const [sectionTranslation, setSectionTranslation] = useState({ title: "", content: "", status: "draft" });
  const [questionTranslation, setQuestionTranslation] = useState({ prompt: "", options: ["", "", ""], feedback: "", status: "draft" });
  const [mediaKind, setMediaKind] = useState<"video" | "audio" | "subtitle">("video");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPublished, setMediaPublished] = useState(false);
  const [certificateFiles, setCertificateFiles] = useState<Record<string, File | undefined>>({});
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadAdminWorkspace() {
      setLoading(true);
      setErrorMessage("");
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError?.name === "AuthSessionMissingError") {
        router.replace("/login");
        return;
      }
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

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .maybeSingle();
      if (profileError) {
        if (active) {
          setErrorMessage(`Administrator role could not be checked: ${profileError.message}`);
          setLoading(false);
        }
        return;
      }
      if (profile?.role !== "admin") {
        if (active) {
          setErrorMessage("Administrator access is required for course management.");
          setLoading(false);
        }
        return;
      }

      const [
        { data: categoryRows, error: categoryError },
        { data: courseRows, error: courseError },
        { data: moduleRows, error: moduleError },
        { data: lessonRows, error: lessonError },
        { data: sectionRows, error: sectionError },
        { data: assessmentRows, error: assessmentError },
        { data: requestRows, error: requestError },
        { data: paymentRows, error: paymentError },
      ] = await Promise.all([
        supabase.from("course_categories").select("id, slug, name, description, sort_order").order("sort_order"),
        supabase.from("courses").select("id, category_id, slug, title, description, is_published, certificate_completion_percent, content_reviewed_at, content_reviewed_by, sort_order").order("sort_order"),
        supabase.from("modules").select("id, course_id, slug, title, description, is_published, sort_order").order("sort_order"),
        supabase.from("lessons").select("id, module_id, slug, title, summary, is_published, sort_order").order("sort_order"),
        supabase.from("lesson_sections").select("id, lesson_id, section_type, title, content, sort_order").order("sort_order"),
        supabase.from("assessments").select("id, assessment_type, lesson_id, section_id, module_id, course_id, title, expected_question_count, pass_percent, is_published"),
        supabase.from("certificate_requests").select("id, student_id, course_id, status, requested_at, certificate_storage_path, issued_payment_id").order("requested_at", { ascending: false }),
        supabase.from("certificate_payments").select("id, request_id, status, attempt_number"),
      ]);
      const dataError = categoryError || courseError || moduleError || lessonError || sectionError || assessmentError || requestError || paymentError;
      if (dataError) {
        if (active) {
          setErrorMessage(
            `The course-management schema is unavailable. Review and apply the proposed migration before using this workspace. Details: ${dataError.message}`
          );
          setLoading(false);
        }
        return;
      }
      if (active) {
        setAuthorized(true);
        setCategories((categoryRows || []) as CourseCategory[]);
        setCourses((courseRows || []) as Course[]);
        setModules((moduleRows || []) as LearningModule[]);
        setLessons((lessonRows || []) as Lesson[]);
        setSections((sectionRows || []) as AdminLessonSection[]);
        setAssessments((assessmentRows || []) as Assessment[]);
        const latestPayments = new Map<string, { id: string; status: string; attempt_number: number }>();
        for (const payment of paymentRows || []) {
          const current = latestPayments.get(payment.request_id);
          if (!current || payment.attempt_number > current.attempt_number) {
            latestPayments.set(payment.request_id, payment);
          }
        }
        setCertificateRequests((requestRows || []).map((request) => {
          const latestPayment = latestPayments.get(request.id);
          return {
            ...request,
            latest_payment_id: latestPayment?.id || null,
            latest_payment_status: latestPayment?.status || null,
          };
        }) as AdminCertificateRequest[]);
        setLoading(false);
      }
    }
    void loadAdminWorkspace();
    return () => {
      active = false;
    };
  }, [refreshToken, router]);

  useEffect(() => {
    const course = courses.find((item) => item.id === selectedCourseId);
    if (course) {
      setCourseForm({
        category_id: course.category_id,
        slug: course.slug,
        title: course.title,
        description: course.description,
        certificate_completion_percent: course.certificate_completion_percent || 100,
        is_published: course.is_published,
      });
    } else {
      setCourseForm({ ...emptyCourse, category_id: categories[0]?.id || "" });
    }
  }, [categories, courses, selectedCourseId]);

  useEffect(() => {
    const module = modules.find((item) => item.id === selectedModuleId);
    setModuleForm(module
      ? {
          course_id: module.course_id,
          slug: module.slug,
          title: module.title,
          description: module.description,
          sort_order: module.sort_order,
          is_published: module.is_published,
        }
      : { ...emptyModule, course_id: selectedCourseId });
  }, [modules, selectedCourseId, selectedModuleId]);

  useEffect(() => {
    const lesson = lessons.find((item) => item.id === selectedLessonId);
    setLessonForm(lesson
      ? {
          module_id: lesson.module_id,
          slug: lesson.slug,
          title: lesson.title,
          summary: lesson.summary,
          sort_order: lesson.sort_order,
          is_published: lesson.is_published,
        }
      : { ...emptyLesson, module_id: selectedModuleId });
  }, [lessons, selectedLessonId, selectedModuleId]);

  useEffect(() => {
    const section = sections.find((item) => item.id === selectedSectionId);
    setSectionForm(section
      ? {
          section_type: section.section_type,
          title: section.title,
          content: section.content,
          sort_order: section.sort_order,
        }
      : { ...emptySection, sort_order: sections.filter((item) => item.lesson_id === selectedLessonId).length + 1 });
  }, [sections, selectedLessonId, selectedSectionId]);

  useEffect(() => {
    let active = true;
    async function loadQuestions() {
      if (!selectedAssessmentId || !authorized) {
        setQuestions([]);
        return;
      }
      const supabase = createClient();
      const [{ data: questionRows, error: questionError }, { data: keyRows, error: keyError }] = await Promise.all([
        supabase.from("assessment_questions").select("id, prompt, options, sort_order").eq("assessment_id", selectedAssessmentId).order("sort_order"),
        supabase.from("assessment_question_keys").select("question_id, correct_option_index, feedback"),
      ]);
      if (!active) return;
      if (questionError || keyError) {
        setErrorMessage(`Assessment questions could not be loaded: ${(questionError || keyError)?.message}`);
        return;
      }
      const keys = new Map((keyRows || []).map((row) => [row.question_id, row]));
      const populated = (questionRows || []).map((row) => ({
        ...row,
        options: row.options as string[],
        correct_option_index: keys.get(row.id)?.correct_option_index ?? 0,
        feedback: keys.get(row.id)?.feedback ?? "",
      }));
      setQuestions(populated);
    }
    void loadQuestions();
    return () => {
      active = false;
    };
  }, [authorized, refreshToken, selectedAssessmentId]);

  useEffect(() => {
    let active = true;
    async function loadTranslations() {
      if (!authorized) return;
      const supabase = createClient();
      const [
        { data: courseText },
        { data: moduleText },
        { data: lessonText },
        { data: sectionText },
        { data: questionText },
      ] = await Promise.all([
        selectedCourseId ? supabase.from("course_localizations").select("title, description, translation_status").eq("course_id", selectedCourseId).eq("language_code", language).maybeSingle() : Promise.resolve({ data: null }),
        selectedModuleId ? supabase.from("module_localizations").select("title, description, translation_status").eq("module_id", selectedModuleId).eq("language_code", language).maybeSingle() : Promise.resolve({ data: null }),
        selectedLessonId ? supabase.from("lesson_localizations").select("title, summary, narration_transcript, translation_status").eq("lesson_id", selectedLessonId).eq("language_code", language).maybeSingle() : Promise.resolve({ data: null }),
        selectedSectionId ? supabase.from("lesson_section_localizations").select("title, content, translation_status").eq("section_id", selectedSectionId).eq("language_code", language).maybeSingle() : Promise.resolve({ data: null }),
        selectedQuestionId ? supabase.from("assessment_question_localizations").select("prompt, options, feedback, translation_status").eq("question_id", selectedQuestionId).eq("language_code", language).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (!active) return;
      setCourseTranslation({
        title: courseText?.title || "",
        description: courseText?.description || "",
        status: courseText?.translation_status || "draft",
      });
      setModuleTranslation({
        title: moduleText?.title || "",
        description: moduleText?.description || "",
        status: moduleText?.translation_status || "draft",
      });
      setLessonTranslation({
        title: lessonText?.title || "",
        summary: lessonText?.summary || "",
        transcript: lessonText?.narration_transcript || "",
        status: lessonText?.translation_status || "draft",
      });
      setSectionTranslation({
        title: sectionText?.title || "",
        content: sectionText?.content || "",
        status: sectionText?.translation_status || "draft",
      });
      setQuestionTranslation({
        prompt: questionText?.prompt || "",
        options: (questionText?.options as string[] | undefined) || ["", "", ""],
        feedback: questionText?.feedback || "",
        status: questionText?.translation_status || "draft",
      });
    }
    void loadTranslations();
    return () => {
      active = false;
    };
  }, [authorized, language, refreshToken, selectedCourseId, selectedLessonId, selectedModuleId, selectedQuestionId, selectedSectionId]);

  function report(error: { message: string } | null, success: string) {
    if (error) {
      setErrorMessage(error.message);
      setSuccessMessage("");
      return false;
    }
    setErrorMessage("");
    setSuccessMessage(success);
    setRefreshToken((value) => value + 1);
    return true;
  }

  async function saveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    const supabase = createClient();
    const payload = {
      ...courseForm,
      slug: courseForm.slug || slugify(courseForm.title),
      sort_order: selectedCourseId
        ? courses.find((item) => item.id === selectedCourseId)?.sort_order || 1
        : courses.filter((item) => item.category_id === courseForm.category_id).length + 1,
    };
    const { error } = selectedCourseId
      ? await supabase.from("courses").update(payload).eq("id", selectedCourseId)
      : await supabase.from("courses").insert(payload);
    report(error, selectedCourseId ? "Course saved." : "Course created as a draft.");
    setWorking(false);
  }

  async function reviewCourseContent() {
    if (!selectedCourseId) return;
    setWorking(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("review_course_content", {
      p_course_id: selectedCourseId,
    });
    report(error, "Course content reviewed. Any later course-content edit clears this review.");
    setWorking(false);
  }

  async function setCoursePublished(isPublished: boolean) {
    if (!selectedCourseId) return;
    setWorking(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("courses")
      .update({ is_published: isPublished })
      .eq("id", selectedCourseId);
    report(error, isPublished ? "Course published." : "Course unpublished.");
    setWorking(false);
  }

  async function saveModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    const supabase = createClient();
    const payload = { ...moduleForm, slug: moduleForm.slug || slugify(moduleForm.title) };
    const { error } = selectedModuleId
      ? await supabase.from("modules").update(payload).eq("id", selectedModuleId)
      : await supabase.from("modules").insert(payload);
    report(error, selectedModuleId ? "Module saved." : "Module created.");
    setWorking(false);
  }

  async function saveLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    const supabase = createClient();
    const payload = { ...lessonForm, slug: lessonForm.slug || slugify(lessonForm.title) };
    const { error } = selectedLessonId
      ? await supabase.from("lessons").update(payload).eq("id", selectedLessonId)
      : await supabase.from("lessons").insert(payload);
    report(error, selectedLessonId ? "Lesson saved." : "Lesson created.");
    setWorking(false);
  }

  async function saveSection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedLessonId) {
      setErrorMessage("Choose or create a lesson before adding a content section.");
      return;
    }
    setWorking(true);
    const supabase = createClient();
    const payload = { ...sectionForm, lesson_id: selectedLessonId };
    const { error } = selectedSectionId
      ? await supabase.from("lesson_sections").update(payload).eq("id", selectedSectionId)
      : await supabase.from("lesson_sections").insert(payload);
    report(error, selectedSectionId ? "Lesson section saved." : "Lesson section created.");
    setWorking(false);
  }

  async function createAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    setErrorMessage("");
    const supabase = createClient();
    const type = assessmentForm.assessment_type;
    const payload = {
      assessment_type: type,
      lesson_id: type === "lesson_quiz" || type === "lesson_check" ? selectedLessonId || null : null,
      section_id: type === "lesson_check" ? selectedSectionId || null : null,
      module_id: type === "module_quiz" ? selectedModuleId || null : null,
      course_id: type === "final_exam" ? selectedCourseId || null : null,
      title: assessmentForm.title.trim(),
      expected_question_count: type === "module_quiz" ? 10 : type === "final_exam" ? 70 : assessmentForm.expected_question_count,
      pass_percent: type === "final_exam" ? 79 : assessmentForm.pass_percent,
      is_published: false,
    };
    const { data, error } = await supabase.from("assessments").insert(payload).select("id").single();
    if (error || !data) {
      setErrorMessage(error?.message || "Assessment was not created.");
      setSuccessMessage("");
    } else {
      setSelectedAssessmentId(data.id);
      setAssessmentForm((current) => ({ ...current, title: "" }));
      setSuccessMessage("Assessment created as a draft. Add all required questions and answer keys before publishing.");
      setErrorMessage("");
      setRefreshToken((value) => value + 1);
    }
    setWorking(false);
  }

  async function saveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAssessmentId || !questionForm.prompt.trim()) {
      setErrorMessage("Choose an assessment and enter a question.");
      return;
    }
    const options = questionForm.options.map((value) => value.trim()).filter(Boolean);
    if (options.length < 2 || questionForm.correct_option_index >= options.length) {
      setErrorMessage("Provide at least two answer options and select a valid correct answer.");
      return;
    }
    setWorking(true);
    const supabase = createClient();
    const assessment = assessments.find((item) => item.id === selectedAssessmentId);
    const currentQuestion = questions.find((item) => item.id === selectedQuestionId);
    const sortOrder = currentQuestion?.sort_order || questions.length + 1;
    const questionPayload = {
      assessment_id: selectedAssessmentId,
      prompt: questionForm.prompt.trim(),
      options,
      sort_order: sortOrder,
    };
    const { data, error } = selectedQuestionId
      ? await supabase.from("assessment_questions").update(questionPayload).eq("id", selectedQuestionId).select("id").single()
      : await supabase.from("assessment_questions").insert(questionPayload).select("id").single();
    if (error || !data) {
      setErrorMessage(error?.message || "Question was not saved.");
      setSuccessMessage("");
      setWorking(false);
      return;
    }
    const { error: keyError } = await supabase.from("assessment_question_keys").upsert(
      {
        question_id: data.id,
        correct_option_index: questionForm.correct_option_index,
        feedback: questionForm.feedback.trim(),
      },
      { onConflict: "question_id" }
    );
    if (keyError) {
      setErrorMessage(`Question was saved, but its answer key was not: ${keyError.message}`);
      setSuccessMessage("");
    } else {
      setErrorMessage("");
      setSuccessMessage(`Question saved${assessment ? ` for ${assessment.title}` : ""}.`);
      setSelectedQuestionId(data.id);
      setRefreshToken((value) => value + 1);
    }
    setWorking(false);
  }

  async function deleteQuestion() {
    if (!selectedQuestionId) return;
    if (!window.confirm("Delete this question and its answer key?")) return;
    setWorking(true);
    const supabase = createClient();
    const { error } = await supabase.from("assessment_questions").delete().eq("id", selectedQuestionId);
    if (report(error, "Question deleted.")) {
      setSelectedQuestionId("");
      setQuestionForm(emptyQuestion);
    }
    setWorking(false);
  }

  async function setAssessmentPublished() {
    const assessment = assessments.find((item) => item.id === selectedAssessmentId);
    if (!assessment) return;
    setWorking(true);
    setErrorMessage("");
    const supabase = createClient();
    const { data: questionRows, error: questionError } = await supabase
      .from("assessment_questions")
      .select("id")
      .eq("assessment_id", assessment.id);
    if (questionError) {
      setErrorMessage(`Assessment questions could not be checked: ${questionError.message}`);
      setWorking(false);
      return;
    }
    const questionIds = (questionRows || []).map((item) => item.id);
    const { data: keyRows, error: keyError } = questionIds.length
      ? await supabase.from("assessment_question_keys").select("question_id").in("question_id", questionIds)
      : { data: [], error: null };
    if (keyError) {
      setErrorMessage(`Answer keys could not be checked: ${keyError.message}`);
      setWorking(false);
      return;
    }
    const expected = assessment.expected_question_count;
    if (!assessment.is_published && (questionIds.length !== expected || (keyRows || []).length !== expected)) {
      setErrorMessage(`This assessment needs exactly ${expected} questions and a saved answer key for each before publishing.`);
      setWorking(false);
      return;
    }
    const { error } = await supabase
      .from("assessments")
      .update({ is_published: !assessment.is_published })
      .eq("id", assessment.id);
    report(error, assessment.is_published ? "Assessment unpublished." : "Assessment published.");
    setWorking(false);
  }

  async function saveTranslations(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    setErrorMessage("");
    const supabase = createClient();
    const results: Array<{ message: string } | null> = [];
    if (selectedCourseId) {
      const { error } = await supabase.from("course_localizations").upsert({
        course_id: selectedCourseId,
        language_code: language,
        title: courseTranslation.title,
        description: courseTranslation.description,
        translation_status: courseTranslation.status,
      }, { onConflict: "course_id,language_code" });
      results.push(error);
    }
    if (selectedModuleId) {
      const { error } = await supabase.from("module_localizations").upsert({
        module_id: selectedModuleId,
        language_code: language,
        title: moduleTranslation.title,
        description: moduleTranslation.description,
        translation_status: moduleTranslation.status,
      }, { onConflict: "module_id,language_code" });
      results.push(error);
    }
    if (selectedLessonId) {
      const { error } = await supabase.from("lesson_localizations").upsert({
        lesson_id: selectedLessonId,
        language_code: language,
        title: lessonTranslation.title,
        summary: lessonTranslation.summary,
        narration_transcript: lessonTranslation.transcript,
        translation_status: lessonTranslation.status,
      }, { onConflict: "lesson_id,language_code" });
      results.push(error);
    }
    if (selectedSectionId) {
      const { error } = await supabase.from("lesson_section_localizations").upsert({
        section_id: selectedSectionId,
        language_code: language,
        title: sectionTranslation.title,
        content: sectionTranslation.content,
        translation_status: sectionTranslation.status,
      }, { onConflict: "section_id,language_code" });
      results.push(error);
    }
    if (selectedQuestionId) {
      const { error } = await supabase.from("assessment_question_localizations").upsert({
        question_id: selectedQuestionId,
        language_code: language,
        prompt: questionTranslation.prompt,
        options: questionTranslation.options,
        feedback: questionTranslation.feedback,
        translation_status: questionTranslation.status,
      }, { onConflict: "question_id,language_code" });
      results.push(error);
    }
    const firstError = results.find((result) => result !== null);
    report(firstError || null, "Translation records saved. Draft translations remain hidden from students.");
    setWorking(false);
  }

  async function saveMedia(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedLessonId) {
      setErrorMessage("Choose a lesson before adding media.");
      return;
    }
    if (!mediaFile && !mediaUrl.trim()) {
      setErrorMessage("Choose a file or enter a real HTTPS media URL.");
      return;
    }
    if (!mediaFile && !/^https:\/\//i.test(mediaUrl.trim())) {
      setErrorMessage("External media URLs must use HTTPS.");
      return;
    }
    let externalUrl: string | null = mediaUrl.trim() || null;
    if (!mediaFile && externalUrl) {
      const youtubeUrl = parseYouTubeUrl(externalUrl);
      if (youtubeUrl.kind === "invalid") {
        setErrorMessage("Enter a valid HTTPS YouTube watch, youtu.be, or embed URL with an 11-character video ID.");
        setSuccessMessage("");
        return;
      }
      if (youtubeUrl.kind === "valid") {
        if (mediaKind !== "video") {
          setErrorMessage("YouTube links can only be used for video. Add audio narration and subtitles as separate assets.");
          setSuccessMessage("");
          return;
        }
        externalUrl = youtubeUrl.embedUrl;
      }
    }
    setWorking(true);
    setErrorMessage("");
    const supabase = createClient();
    let sourceKind: "storage" | "external" = "external";
    let storagePath: string | null = null;
    if (mediaFile) {
      const extension = mediaFile.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "bin";
      storagePath = `${selectedLessonId}/${language}/${mediaKind}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("course-materials")
        .upload(storagePath, mediaFile, { upsert: false, contentType: mediaFile.type || undefined });
      if (uploadError) {
        setErrorMessage(`Media upload failed: ${uploadError.message}`);
        setSuccessMessage("");
        setWorking(false);
        return;
      }
      sourceKind = "storage";
      externalUrl = null;
    }
    const { error } = await supabase.from("lesson_media").upsert({
      lesson_id: selectedLessonId,
      media_kind: mediaKind,
      language_code: language,
      source_kind: sourceKind,
      external_url: externalUrl,
      storage_bucket_id: sourceKind === "storage" ? "course-materials" : null,
      storage_path: storagePath,
      is_published: mediaPublished,
    }, { onConflict: "lesson_id,media_kind,language_code" });
    report(error, error ? "" : `${mediaKind} media reference saved${mediaPublished ? " and published" : " as a draft"}.`);
    setMediaFile(null);
    setMediaUrl("");
    setWorking(false);
  }

  async function reviewCertificate(requestId: string, decision: "approved" | "rejected") {
    setWorking(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("review_certificate_request", {
      p_request_id: requestId,
      p_decision: decision,
      p_admin_note: null,
    });
    report(error, error ? "" : `Certificate request ${decision}.`);
    setWorking(false);
  }

  async function issueCertificate(requestId: string) {
    const file = certificateFiles[requestId];
    if (!file || file.type !== "application/pdf") {
      setErrorMessage("Choose the approved certificate PDF before issuing.");
      return;
    }
    setWorking(true);
    setErrorMessage("");
    const supabase = createClient();
    const path = `${requestId}/${crypto.randomUUID()}.pdf`;
    const { error: uploadError } = await supabase.storage
      .from("certificate-files")
      .upload(path, file, { upsert: false, contentType: "application/pdf" });
    if (uploadError) {
      setErrorMessage(`Certificate upload failed: ${uploadError.message}`);
      setSuccessMessage("");
      setWorking(false);
      return;
    }
    const { error } = await supabase.rpc("issue_certificate", {
      p_request_id: requestId,
      p_storage_path: path,
    });
    if (error) {
      await supabase.storage.from("certificate-files").remove([path]);
      setErrorMessage(`Certificate could not be issued: ${error.message}`);
      setSuccessMessage("");
    } else {
      setErrorMessage("");
      setSuccessMessage("Certificate issued. It is now available to the approved student.");
      setRefreshToken((value) => value + 1);
    }
    setWorking(false);
  }

  const availableModules = modules.filter((item) => item.course_id === selectedCourseId);
  const availableLessons = lessons.filter((item) => item.module_id === selectedModuleId);
  const availableSections = sections.filter((item) => item.lesson_id === selectedLessonId);
  const selectedQuestion = questions.find((item) => item.id === selectedQuestionId);

  useEffect(() => {
    if (!selectedQuestion) {
      setQuestionForm(emptyQuestion);
      return;
    }
    const supabase = createClient();
    let active = true;
    void supabase
      .from("assessment_question_keys")
      .select("correct_option_index, feedback")
      .eq("question_id", selectedQuestion.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setErrorMessage(`Answer key could not be loaded: ${error.message}`);
          return;
        }
        setQuestionForm({
          prompt: selectedQuestion.prompt,
          options: [...selectedQuestion.options],
          correct_option_index: data?.correct_option_index ?? 0,
          feedback: data?.feedback || "",
        });
      });
    return () => {
      active = false;
    };
  }, [selectedQuestion]);

  if (loading) {
    return <main className="learning-page"><p className="learning-status">Loading admin workspace…</p></main>;
  }

  if (!authorized) {
    return (
      <main className="learning-page">
        <div className="learning-container">
          <section className="learning-empty" role="alert">
            <h1>Admin workspace unavailable</h1>
            <p>{errorMessage || "Administrator access is required."}</p>
            <Link href="/dashboard" className="learning-primary-link">Return to dashboard</Link>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="learning-page admin-page">
      <header className="learning-header">
        <Link href="/dashboard" className="learning-back">← Dashboard</Link>
        <span className="learning-brand">COURSE MANAGEMENT</span>
        <span className="admin-role-chip">Administrator</span>
      </header>
      <div className="learning-container">
        <section className="course-hero">
          <p className="learning-eyebrow">CURRICULUM WORKSPACE</p>
          <h1>Manage learning content</h1>
          <p>Create and edit courses, modules, lessons, sections, assessments, translations, and real media files. Publishing is blocked until required content is complete.</p>
        </section>

        {errorMessage && <p className="learning-error" role="alert">{errorMessage}</p>}
        {successMessage && <p className="learning-success" role="status">{successMessage}</p>}

        <nav className="admin-section-nav" aria-label="Course management sections">
          <a href="#curriculum">Curriculum</a>
          <a href="#assessments">Assessments</a>
          <a href="#translations">Translations</a>
          <a href="#media">Media</a>
          <a href="#certificates">Certificates</a>
        </nav>

        <section className="admin-card" id="curriculum">
          <div className="admin-card-heading">
            <div><p className="learning-eyebrow">COURSES AND LESSONS</p><h2>Curriculum editor</h2></div>
            <span className="admin-count">{courses.length} courses</span>
          </div>
          <div className="admin-edit-grid">
            <div className="admin-picker-stack">
              <label>Course
                <select value={selectedCourseId} onChange={(event) => {
                  setSelectedCourseId(event.target.value);
                  setSelectedModuleId("");
                  setSelectedLessonId("");
                  setSelectedSectionId("");
                }}>
                  <option value="">New course…</option>
                  {courses.map((item) => <option key={item.id} value={item.id}>{item.title}{item.is_published ? " · Published" : " · Draft"}</option>)}
                </select>
              </label>
              <label>Module
                <select value={selectedModuleId} onChange={(event) => {
                  setSelectedModuleId(event.target.value);
                  setSelectedLessonId("");
                  setSelectedSectionId("");
                }}>
                  <option value="">New module…</option>
                  {availableModules.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                </select>
              </label>
              <label>Lesson
                <select value={selectedLessonId} onChange={(event) => {
                  setSelectedLessonId(event.target.value);
                  setSelectedSectionId("");
                }}>
                  <option value="">New lesson…</option>
                  {availableLessons.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                </select>
              </label>
              <label>Lesson section
                <select value={selectedSectionId} onChange={(event) => setSelectedSectionId(event.target.value)}>
                  <option value="">New section…</option>
                  {availableSections.map((item) => <option key={item.id} value={item.id}>{item.sort_order}. {item.title}</option>)}
                </select>
              </label>
            </div>

            <div className="admin-forms-stack">
              <form className="admin-form" onSubmit={saveCourse}>
                <h3>{selectedCourseId ? "Edit course" : "Create course"}</h3>
                <label>Category
                  <select required value={courseForm.category_id} onChange={(event) => setCourseForm({ ...courseForm, category_id: event.target.value })}>
                    <option value="">Choose category</option>
                    {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
                <label>Course title<input required value={courseForm.title} onChange={(event) => setCourseForm({ ...courseForm, title: event.target.value })} /></label>
                <label>Slug<input value={courseForm.slug} onChange={(event) => setCourseForm({ ...courseForm, slug: event.target.value })} placeholder={slugify(courseForm.title) || "generated-from-title"} /></label>
                <label>Description<textarea required rows={3} value={courseForm.description} onChange={(event) => setCourseForm({ ...courseForm, description: event.target.value })} /></label>
                <label>Certificate lesson-completion requirement (%)
                  <input type="number" min="1" max="100" required value={courseForm.certificate_completion_percent} onChange={(event) => setCourseForm({ ...courseForm, certificate_completion_percent: Number(event.target.value) })} />
                </label>
                <button className="learning-primary-button" disabled={working}>{selectedCourseId ? "Save course" : "Create draft course"}</button>
              </form>

              {selectedCourseId && (() => {
                const selectedCourse = courses.find((item) => item.id === selectedCourseId);
                if (!selectedCourse) return null;
                const hasCurrentReview = Boolean(
                  selectedCourse.content_reviewed_at && selectedCourse.content_reviewed_by
                );
                return (
                  <div className="admin-publication-control">
                    <h3>Review and publication</h3>
                    <p>
                      {selectedCourse.content_reviewed_at && selectedCourse.content_reviewed_by
                        ? `Reviewed ${new Date(selectedCourse.content_reviewed_at).toLocaleString()}. Content edits clear this review.`
                        : "Not reviewed. Review the complete course before publishing."}
                    </p>
                    <button type="button" className="learning-secondary-button" onClick={() => void reviewCourseContent()} disabled={working || selectedCourse.is_published}>
                      Mark course reviewed
                    </button>
                    <button type="button" className="learning-primary-button" onClick={() => void setCoursePublished(!selectedCourse.is_published)} disabled={working || (!selectedCourse.is_published && !hasCurrentReview)}>
                      {selectedCourse.is_published ? "Unpublish course" : "Publish reviewed course"}
                    </button>
                  </div>
                );
              })()}

              {selectedCourseId && (
                <form className="admin-form" onSubmit={saveModule}>
                  <h3>{selectedModuleId ? "Edit module" : "Create module"}</h3>
                  <label>Title<input required value={moduleForm.title} onChange={(event) => setModuleForm({ ...moduleForm, title: event.target.value })} /></label>
                  <label>Slug<input value={moduleForm.slug} onChange={(event) => setModuleForm({ ...moduleForm, slug: event.target.value })} placeholder={slugify(moduleForm.title)} /></label>
                  <label>Description<textarea rows={2} value={moduleForm.description} onChange={(event) => setModuleForm({ ...moduleForm, description: event.target.value })} /></label>
                  <label>Sort order<input type="number" min="1" value={moduleForm.sort_order} onChange={(event) => setModuleForm({ ...moduleForm, sort_order: Number(event.target.value) })} /></label>
                  <label className="admin-checkbox"><input type="checkbox" checked={moduleForm.is_published} onChange={(event) => setModuleForm({ ...moduleForm, is_published: event.target.checked })} /> Module published</label>
                  <button className="learning-secondary-button" disabled={working}>{selectedModuleId ? "Save module" : "Create module"}</button>
                </form>
              )}

              {selectedModuleId && (
                <form className="admin-form" onSubmit={saveLesson}>
                  <h3>{selectedLessonId ? "Edit lesson" : "Create lesson"}</h3>
                  <label>Title<input required value={lessonForm.title} onChange={(event) => setLessonForm({ ...lessonForm, title: event.target.value })} /></label>
                  <label>Slug<input value={lessonForm.slug} onChange={(event) => setLessonForm({ ...lessonForm, slug: event.target.value })} placeholder={slugify(lessonForm.title)} /></label>
                  <label>Summary<textarea rows={2} value={lessonForm.summary} onChange={(event) => setLessonForm({ ...lessonForm, summary: event.target.value })} /></label>
                  <label>Sort order<input type="number" min="1" value={lessonForm.sort_order} onChange={(event) => setLessonForm({ ...lessonForm, sort_order: Number(event.target.value) })} /></label>
                  <label className="admin-checkbox"><input type="checkbox" checked={lessonForm.is_published} onChange={(event) => setLessonForm({ ...lessonForm, is_published: event.target.checked })} /> Lesson published</label>
                  <button className="learning-secondary-button" disabled={working}>{selectedLessonId ? "Save lesson" : "Create lesson"}</button>
                </form>
              )}

              {selectedLessonId && (
                <form className="admin-form" onSubmit={saveSection}>
                  <h3>{selectedSectionId ? "Edit lesson section" : "Add lesson section"}</h3>
                  <label>Section type
                    <select value={sectionForm.section_type} onChange={(event) => setSectionForm({ ...sectionForm, section_type: event.target.value as LessonSection["section_type"] })}>
                      {["objective", "explanation", "example", "vocabulary", "activity", "knowledge_check"].map((item) => <option key={item} value={item}>{item.replace("_", " ")}</option>)}
                    </select>
                  </label>
                  <label>Title<input required value={sectionForm.title} onChange={(event) => setSectionForm({ ...sectionForm, title: event.target.value })} /></label>
                  <label>Teaching content<textarea required rows={6} value={sectionForm.content} onChange={(event) => setSectionForm({ ...sectionForm, content: event.target.value })} /></label>
                  <label>Sort order<input type="number" min="1" value={sectionForm.sort_order} onChange={(event) => setSectionForm({ ...sectionForm, sort_order: Number(event.target.value) })} /></label>
                  <button className="learning-secondary-button" disabled={working}>{selectedSectionId ? "Save section" : "Add section"}</button>
                </form>
              )}
            </div>
          </div>
          <p className="admin-hint">An unpublished course is hidden from students. Publishing requires an administrator review, complete translations, assessments, and lessons. Video, audio, and subtitle assets are optional for publication. Any course-content edit clears the review.</p>
        </section>

        <section className="admin-card" id="assessments">
          <div className="admin-card-heading"><div><p className="learning-eyebrow">QUESTION BANK</p><h2>Quizzes and exams</h2></div></div>
          <div className="admin-edit-grid">
            <div className="admin-picker-stack">
              <label>Existing assessment
                <select value={selectedAssessmentId} onChange={(event) => {
                  setSelectedAssessmentId(event.target.value);
                  setSelectedQuestionId("");
                }}>
                  <option value="">Choose assessment…</option>
                  {assessments.map((item) => <option key={item.id} value={item.id}>{item.title} · {item.expected_question_count} questions{item.is_published ? " · Published" : " · Draft"}</option>)}
                </select>
              </label>
              {selectedAssessmentId && (
                <label>Question
                  <select value={selectedQuestionId} onChange={(event) => setSelectedQuestionId(event.target.value)}>
                    <option value="">New question…</option>
                    {questions.map((item) => <option key={item.id} value={item.id}>{item.sort_order}. {item.prompt.slice(0, 70)}</option>)}
                  </select>
                </label>
              )}
              {selectedAssessmentId && (
                <div className="admin-publication-control">
                  <p>{assessments.find((item) => item.id === selectedAssessmentId)?.is_published ? "This assessment is published." : "This assessment is a draft."}</p>
                  <button type="button" className="learning-secondary-button" onClick={() => void setAssessmentPublished()} disabled={working}>
                    {assessments.find((item) => item.id === selectedAssessmentId)?.is_published ? "Unpublish assessment" : "Publish assessment"}
                  </button>
                </div>
              )}
            </div>
            <div className="admin-forms-stack">
              <form className="admin-form" onSubmit={createAssessment}>
                <h3>Create assessment</h3>
                <label>Type
                  <select value={assessmentForm.assessment_type} onChange={(event) => {
                    const type = event.target.value as Assessment["assessment_type"];
                    setAssessmentForm((current) => ({
                      ...current,
                      assessment_type: type,
                      expected_question_count: type === "module_quiz" ? 10 : type === "final_exam" ? 70 : 3,
                    }));
                  }}>
                    <option value="lesson_quiz">Lesson quiz</option>
                    <option value="lesson_check">Lesson knowledge check</option>
                    <option value="module_quiz">Module quiz (10 questions)</option>
                    <option value="final_exam">Final exam (70 questions)</option>
                  </select>
                </label>
                <label>Title<input required value={assessmentForm.title} onChange={(event) => setAssessmentForm({ ...assessmentForm, title: event.target.value })} /></label>
                {(assessmentForm.assessment_type === "lesson_quiz" || assessmentForm.assessment_type === "lesson_check") && (
                  <label>Expected questions<input type="number" min="1" max="20" value={assessmentForm.expected_question_count} onChange={(event) => setAssessmentForm({ ...assessmentForm, expected_question_count: Number(event.target.value) })} /></label>
                )}
                <label>Passing percentage<input type="number" min="0" max="100" value={assessmentForm.pass_percent} disabled={assessmentForm.assessment_type === "final_exam"} onChange={(event) => setAssessmentForm({ ...assessmentForm, pass_percent: Number(event.target.value) })} /></label>
                <button className="learning-primary-button" disabled={working || !selectedCourseId}>Create draft assessment</button>
              </form>

              {selectedAssessmentId && (
                <form className="admin-form" onSubmit={saveQuestion}>
                  <h3>{selectedQuestionId ? "Edit question" : "Add question"}</h3>
                  <label>Question<textarea required rows={3} value={questionForm.prompt} onChange={(event) => setQuestionForm({ ...questionForm, prompt: event.target.value })} /></label>
                  {questionForm.options.map((option, index) => (
                    <label key={index}>Option {index + 1}
                      <input value={option} onChange={(event) => setQuestionForm((current) => {
                        const nextOptions = [...current.options];
                        nextOptions[index] = event.target.value;
                        return { ...current, options: nextOptions };
                      })} />
                    </label>
                  ))}
                  <label>Correct option
                    <select value={questionForm.correct_option_index} onChange={(event) => setQuestionForm({ ...questionForm, correct_option_index: Number(event.target.value) })}>
                      {questionForm.options.map((option, index) => <option key={index} value={index} disabled={!option.trim()}>Option {index + 1}</option>)}
                    </select>
                  </label>
                  <label>Feedback<textarea rows={2} value={questionForm.feedback} onChange={(event) => setQuestionForm({ ...questionForm, feedback: event.target.value })} /></label>
                  <button className="learning-secondary-button" disabled={working}>{selectedQuestionId ? "Save question" : "Add question"}</button>
                  {selectedQuestionId && <button type="button" className="admin-delete-button" onClick={() => void deleteQuestion()} disabled={working}>Delete question</button>}
                </form>
              )}
            </div>
          </div>
        </section>

        <section className="admin-card" id="translations">
          <div className="admin-card-heading"><div><p className="learning-eyebrow">LANGUAGE REVIEW</p><h2>Translations and narration</h2></div></div>
          <form className="admin-form" onSubmit={saveTranslations}>
            <label>Language
              <select value={language} onChange={(event) => setLanguage(event.target.value as LanguageCode)}>
                {supportedLanguages.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
              </select>
            </label>
            <p className="admin-hint">Choose a course, module, lesson, section, or quiz question in the curriculum editor above. Save each translation as draft until it has been reviewed. Only published translations are visible to students.</p>
            {selectedCourseId && (
              <div className="admin-translation-group">
                <h3>Course translation</h3>
                <label>Title<input value={courseTranslation.title} onChange={(event) => setCourseTranslation({ ...courseTranslation, title: event.target.value })} /></label>
                <label>Description<textarea rows={2} value={courseTranslation.description} onChange={(event) => setCourseTranslation({ ...courseTranslation, description: event.target.value })} /></label>
                <label>Review status<select value={courseTranslation.status} onChange={(event) => setCourseTranslation({ ...courseTranslation, status: event.target.value })}><option value="draft">Draft</option><option value="reviewed">Reviewed</option><option value="published">Published</option></select></label>
              </div>
            )}
            {selectedModuleId && (
              <div className="admin-translation-group">
                <h3>Module translation</h3>
                <label>Title<input value={moduleTranslation.title} onChange={(event) => setModuleTranslation({ ...moduleTranslation, title: event.target.value })} /></label>
                <label>Description<textarea rows={2} value={moduleTranslation.description} onChange={(event) => setModuleTranslation({ ...moduleTranslation, description: event.target.value })} /></label>
                <label>Review status<select value={moduleTranslation.status} onChange={(event) => setModuleTranslation({ ...moduleTranslation, status: event.target.value })}><option value="draft">Draft</option><option value="reviewed">Reviewed</option><option value="published">Published</option></select></label>
              </div>
            )}
            {selectedLessonId && (
              <div className="admin-translation-group">
                <h3>Lesson title, summary, and narration script</h3>
                <label>Title<input value={lessonTranslation.title} onChange={(event) => setLessonTranslation({ ...lessonTranslation, title: event.target.value })} /></label>
                <label>Summary<textarea rows={2} value={lessonTranslation.summary} onChange={(event) => setLessonTranslation({ ...lessonTranslation, summary: event.target.value })} /></label>
                <label>Complete narration transcript<textarea required rows={7} value={lessonTranslation.transcript} onChange={(event) => setLessonTranslation({ ...lessonTranslation, transcript: event.target.value })} /></label>
                <label>Review status<select value={lessonTranslation.status} onChange={(event) => setLessonTranslation({ ...lessonTranslation, status: event.target.value })}><option value="draft">Draft</option><option value="reviewed">Reviewed</option><option value="published">Published</option></select></label>
              </div>
            )}
            {selectedSectionId && (
              <div className="admin-translation-group">
                <h3>Lesson section translation</h3>
                <label>Section title<input value={sectionTranslation.title} onChange={(event) => setSectionTranslation({ ...sectionTranslation, title: event.target.value })} /></label>
                <label>Section content<textarea rows={6} value={sectionTranslation.content} onChange={(event) => setSectionTranslation({ ...sectionTranslation, content: event.target.value })} /></label>
                <label>Review status<select value={sectionTranslation.status} onChange={(event) => setSectionTranslation({ ...sectionTranslation, status: event.target.value })}><option value="draft">Draft</option><option value="reviewed">Reviewed</option><option value="published">Published</option></select></label>
              </div>
            )}
            {selectedQuestionId && (
              <div className="admin-translation-group">
                <h3>Quiz question translation</h3>
                <label>Prompt<textarea rows={2} value={questionTranslation.prompt} onChange={(event) => setQuestionTranslation({ ...questionTranslation, prompt: event.target.value })} /></label>
                {questionTranslation.options.map((option, index) => <label key={index}>Option {index + 1}<input value={option} onChange={(event) => setQuestionTranslation((current) => {
                  const nextOptions = [...current.options];
                  nextOptions[index] = event.target.value;
                  return { ...current, options: nextOptions };
                })} /></label>)}
                <label>Feedback<textarea rows={2} value={questionTranslation.feedback} onChange={(event) => setQuestionTranslation({ ...questionTranslation, feedback: event.target.value })} /></label>
                <label>Review status<select value={questionTranslation.status} onChange={(event) => setQuestionTranslation({ ...questionTranslation, status: event.target.value })}><option value="draft">Draft</option><option value="reviewed">Reviewed</option><option value="published">Published</option></select></label>
              </div>
            )}
            <button className="learning-primary-button" disabled={working || !selectedCourseId}>Save selected translations</button>
          </form>
        </section>

        <section className="admin-card" id="media">
          <div className="admin-card-heading"><div><p className="learning-eyebrow">REAL ASSETS ONLY</p><h2>Video, audio, and subtitles</h2></div></div>
          <form className="admin-form" onSubmit={saveMedia}>
            <p className="admin-hint">Upload a recording or enter a real HTTPS URL. Nothing is invented or marked available until an administrator publishes the reference.</p>
            <label>Media language
              <select value={language} onChange={(event) => setLanguage(event.target.value as LanguageCode)}>
                {supportedLanguages.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
              </select>
            </label>
            <label>Media type
              <select value={mediaKind} onChange={(event) => setMediaKind(event.target.value as typeof mediaKind)}>
                <option value="video">Video</option><option value="audio">Audio narration</option><option value="subtitle">Subtitle track (.vtt)</option>
              </select>
            </label>
            <label>Upload file<input type="file" accept={mediaKind === "video" ? "video/*" : mediaKind === "audio" ? "audio/*" : ".vtt,text/vtt"} onChange={(event) => setMediaFile(event.target.files?.[0] || null)} /></label>
            <label>Or HTTPS media URL<input type="url" inputMode="url" value={mediaUrl} onChange={(event) => setMediaUrl(event.target.value)} placeholder="https://…" /></label>
            {mediaKind === "video" && <p className="admin-hint">YouTube watch, youtu.be, and embed URLs are saved as privacy-enhanced embeds. Direct HTTPS video URLs are also supported.</p>}
            <label className="admin-checkbox"><input type="checkbox" checked={mediaPublished} onChange={(event) => setMediaPublished(event.target.checked)} /> Publish this asset after review</label>
            <button className="learning-primary-button" disabled={working || !selectedLessonId}>{working ? "Saving…" : "Upload and save media"}</button>
          </form>
        </section>

        <section className="admin-card" id="certificates">
          <div className="admin-card-heading"><div><p className="learning-eyebrow">STUDENT REQUESTS</p><h2>Certificate review</h2></div><span className="admin-count">{certificateRequests.length} requests</span></div>
          {certificateRequests.length ? (
            <div className="admin-request-list">
              {certificateRequests.map((request) => (
                <article className="admin-request" key={request.id}>
                  <div><strong>{courses.find((item) => item.id === request.course_id)?.title || "Course"}</strong><p>Student request · {request.status}</p></div>
                  {request.status === "awaiting_admin_review" && (
                    <div className="admin-request-actions">
                      <button type="button" className="learning-primary-button" onClick={() => void reviewCertificate(request.id, "approved")} disabled={working}>Approve</button>
                      <button type="button" className="admin-delete-button" onClick={() => void reviewCertificate(request.id, "rejected")} disabled={working}>Reject</button>
                    </div>
                  )}
                  {request.status === "approved"
                    && request.latest_payment_status === "paid"
                    && request.latest_payment_id !== request.issued_payment_id && (
                    <div className="admin-issue-certificate">
                      <label>Certificate PDF<input type="file" accept="application/pdf,.pdf" onChange={(event) => setCertificateFiles((current) => ({ ...current, [request.id]: event.target.files?.[0] }))} /></label>
                      <button type="button" className="learning-primary-button" onClick={() => void issueCertificate(request.id)} disabled={working}>{request.certificate_storage_path ? "Upload and reissue certificate" : "Upload and issue certificate"}</button>
                    </div>
                  )}
                  {request.certificate_storage_path && (
                    <span className="admin-count">
                      {request.issued_payment_id === request.latest_payment_id && request.latest_payment_status === "paid"
                        ? "Issued"
                        : "Previously issued"}
                    </span>
                  )}
                </article>
              ))}
            </div>
          ) : <p className="admin-hint">No certificate requests yet. Payment verification must be connected to the selected provider before requests can reach administrator review.</p>}
        </section>
      </div>
    </main>
  );
}
