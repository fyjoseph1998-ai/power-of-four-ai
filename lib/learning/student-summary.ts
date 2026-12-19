import { createClient } from "@/lib/supabase/client";
import type {
  Course,
  LearningModule,
  Lesson,
  LessonProgress,
} from "@/lib/learning/types";

export type CourseLearningStatus = "not_started" | "in_progress" | "completed";

export interface StudentCourseSummary {
  id: string;
  slug: string;
  title: string;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  status: CourseLearningStatus;
}

export interface EarnedCourseCertificate {
  courseId: string;
  courseTitle: string;
  courseSlug: string | null;
}

export interface StudentLearningSummary {
  courses: StudentCourseSummary[];
  coursesWithActivity: StudentCourseSummary[];
  coursesInProgress: StudentCourseSummary[];
  completedCourses: StudentCourseSummary[];
  completedLessons: number;
  totalPublishedLessons: number;
  overallProgressPercent: number | null;
  earnedCertificates: EarnedCourseCertificate[];
}

export async function loadStudentLearningSummary(
  studentId: string,
): Promise<StudentLearningSummary> {
  const supabase = createClient();
  const [
    { data: courseRows, error: courseError },
    { data: moduleRows, error: moduleError },
    { data: lessonRows, error: lessonError },
    { data: progressRows, error: progressError },
    { data: certificateRows, error: certificateError },
  ] = await Promise.all([
    supabase
      .from("courses")
      .select("id, slug, title, category_id, description, is_published, sort_order")
      .eq("is_published", true)
      .order("sort_order"),
    supabase
      .from("modules")
      .select("id, course_id, slug, title, description, is_published, sort_order")
      .eq("is_published", true)
      .order("sort_order"),
    supabase
      .from("lessons")
      .select("id, module_id, slug, title, summary, is_published, sort_order")
      .eq("is_published", true)
      .order("sort_order"),
    supabase
      .from("lesson_progress")
      .select("lesson_id, first_started_at, last_opened_at, completed_at, open_count")
      .eq("student_id", studentId),
    supabase
      .from("certificate_requests")
      .select("course_id, status, certificate_storage_path, issued_payment_id")
      .eq("student_id", studentId),
  ]);
  const queryError =
    courseError || moduleError || lessonError || progressError || certificateError;

  if (queryError) {
    throw new Error(`Student learning data could not be loaded: ${queryError.message}`);
  }

  const courses = (courseRows || []) as Course[];
  const modules = (moduleRows || []) as LearningModule[];
  const lessons = (lessonRows || []) as Lesson[];
  const progress = (progressRows || []) as LessonProgress[];
  const courseById = new Map(courses.map((course) => [course.id, course]));
  const courseByModule = new Map(
    modules
      .filter((module) => courseById.has(module.course_id))
      .map((module) => [module.id, module.course_id]),
  );
  const courseByLesson = new Map(
    lessons
      .map((lesson) => [lesson.id, courseByModule.get(lesson.module_id)])
      .filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
  const progressByLesson = new Map(
    progress
      .filter((item) => courseByLesson.has(item.lesson_id))
      .map((item) => [item.lesson_id, item]),
  );

  const courseSummaries: StudentCourseSummary[] = courses.map((course) => {
    const courseLessons = lessons.filter(
      (lesson) => courseByLesson.get(lesson.id) === course.id,
    );
    const completedCount = courseLessons.filter(
      (lesson) => Boolean(progressByLesson.get(lesson.id)?.completed_at),
    ).length;
    const started = courseLessons.some((lesson) => progressByLesson.has(lesson.id));
    const progressPercent = courseLessons.length
      ? Math.round((completedCount / courseLessons.length) * 100)
      : 0;
    const status: CourseLearningStatus =
      courseLessons.length > 0 && completedCount === courseLessons.length
        ? "completed"
        : started
          ? "in_progress"
          : "not_started";

    return {
      id: course.id,
      slug: course.slug,
      title: course.title,
      totalLessons: courseLessons.length,
      completedLessons: completedCount,
      progressPercent,
      status,
    };
  });
  const totalPublishedLessons = [...courseByLesson.keys()].length;
  const completedLessons = [...progressByLesson.keys()].filter(
    (lessonId) => Boolean(progressByLesson.get(lessonId)?.completed_at),
  ).length;
  const requestRows = certificateRows || [];
  const issuedPaymentIds = requestRows
    .filter(
      (request) =>
        request.status === "approved" &&
        request.certificate_storage_path &&
        request.issued_payment_id,
    )
    .map((request) => request.issued_payment_id as string);
  let paidPaymentIds = new Set<string>();

  if (issuedPaymentIds.length) {
    const { data: paymentRows, error: paymentError } = await supabase
      .from("certificate_payments")
      .select("id, status")
      .in("id", issuedPaymentIds);

    if (paymentError) {
      throw new Error(`Certificate payment status could not be loaded: ${paymentError.message}`);
    }

    paidPaymentIds = new Set(
      (paymentRows || [])
        .filter((payment) => payment.status === "paid")
        .map((payment) => payment.id),
    );
  }

  const earnedCertificates = requestRows
    .filter(
      (request) =>
        request.status === "approved" &&
        Boolean(request.certificate_storage_path) &&
        Boolean(request.issued_payment_id) &&
        paidPaymentIds.has(request.issued_payment_id as string),
    )
    .map((request) => ({
      courseId: request.course_id,
      courseTitle: courseById.get(request.course_id)?.title || "Course certificate",
      courseSlug: courseById.get(request.course_id)?.slug || null,
    }));

  return {
    courses: courseSummaries,
    coursesWithActivity: courseSummaries.filter(
      (course) => course.status !== "not_started",
    ),
    coursesInProgress: courseSummaries.filter(
      (course) => course.status === "in_progress",
    ),
    completedCourses: courseSummaries.filter(
      (course) => course.status === "completed",
    ),
    completedLessons,
    totalPublishedLessons,
    overallProgressPercent: totalPublishedLessons
      ? Math.round((completedLessons / totalPublishedLessons) * 100)
      : null,
    earnedCertificates,
  };
}
