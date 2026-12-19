export type LanguageCode = "en" | "pt" | "fr" | "ht" | "es";

export const supportedLanguages: Array<{ code: LanguageCode; label: string }> = [
  { code: "en", label: "English" },
  { code: "pt", label: "Português" },
  { code: "fr", label: "Français" },
  { code: "ht", label: "Kreyòl Ayisyen" },
  { code: "es", label: "Español" },
];

export interface CourseCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  sort_order: number;
}

export interface Course {
  id: string;
  category_id: string;
  slug: string;
  title: string;
  description: string;
  is_published: boolean;
  certificate_completion_percent?: number;
  content_reviewed_at?: string | null;
  content_reviewed_by?: string | null;
  sort_order?: number;
}

export interface LearningModule {
  id: string;
  course_id: string;
  slug: string;
  title: string;
  description: string;
  is_published: boolean;
  sort_order: number;
}

export interface Lesson {
  id: string;
  module_id: string;
  slug: string;
  title: string;
  summary: string;
  is_published: boolean;
  sort_order: number;
}

export interface LessonSection {
  id: string;
  lesson_id: string;
  section_type:
    | "objective"
    | "explanation"
    | "example"
    | "vocabulary"
    | "activity"
    | "knowledge_check";
  title: string;
  content: string;
  sort_order: number;
}

export interface LessonProgress {
  lesson_id: string;
  first_started_at: string;
  last_opened_at: string;
  completed_at: string | null;
  open_count: number;
}

export interface Assessment {
  id: string;
  assessment_type: "lesson_check" | "lesson_quiz" | "module_quiz" | "final_exam";
  lesson_id: string | null;
  section_id: string | null;
  module_id: string | null;
  course_id: string | null;
  title: string;
  expected_question_count: number;
  pass_percent: number;
  is_published: boolean;
}

export interface AssessmentQuestion {
  id: string;
  assessment_id: string;
  prompt: string;
  options: string[];
  sort_order: number;
}

export interface LessonMedia {
  id: string;
  lesson_id: string;
  media_kind: "video" | "audio" | "subtitle";
  language_code: LanguageCode;
  source_kind: "pending" | "storage" | "external";
  external_url: string | null;
  storage_bucket_id: string | null;
  storage_path: string | null;
  is_published: boolean;
}
