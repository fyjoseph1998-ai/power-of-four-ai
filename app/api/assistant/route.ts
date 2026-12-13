import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const supportedLanguages = ["en", "pt", "fr", "ht", "es"] as const;
type LanguageCode = (typeof supportedLanguages)[number];
const languageNames: Record<LanguageCode, string> = {
  en: "English",
  pt: "Portuguese",
  fr: "French",
  ht: "Haitian Creole",
  es: "Spanish",
};

export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      { error: "Authentication is not configured on the server." },
      { status: 500 }
    );
  }

  let body: { question?: unknown; lessonId?: unknown; language?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const question = typeof body.question === "string" ? body.question.trim() : "";
  const lessonId = typeof body.lessonId === "string" ? body.lessonId : null;
  const language = supportedLanguages.includes(body.language as LanguageCode)
    ? (body.language as LanguageCode)
    : "en";
  if (!question || question.length > 1200) {
    return NextResponse.json(
      { error: "Enter a question of 1 to 1,200 characters." },
      { status: 400 }
    );
  }
  if (lessonId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(lessonId)) {
    return NextResponse.json({ error: "The lesson ID is invalid." }, { status: 400 });
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (values) => {
        values.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      },
    },
  });
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Sign in to use the AI Assistant." }, { status: 401 });
  }

  const providerKey = process.env.OPENAI_API_KEY;
  if (!providerKey) {
    return NextResponse.json(
      { error: "The AI Assistant is not configured. A server-side provider key is required." },
      { status: 503 }
    );
  }

  let lessonContext = "No specific lesson was selected. Explain concepts at a beginner level.";
  if (lessonId) {
    const { data: lesson, error: lessonError } = await supabase
      .from("lessons")
      .select("id, module_id, title, summary")
      .eq("id", lessonId)
      .eq("is_published", true)
      .maybeSingle();
    if (lessonError) {
      return NextResponse.json(
        { error: "Published lesson content is currently unavailable." },
        { status: 503 }
      );
    }
    if (!lesson) {
      return NextResponse.json({ error: "That published lesson was not found." }, { status: 404 });
    }

    const [
      { data: module, error: moduleError },
      { data: lessonTranslation, error: translationError },
    ] = await Promise.all([
      supabase
        .from("modules")
        .select("id, course_id, title")
        .eq("id", lesson.module_id)
        .eq("is_published", true)
        .maybeSingle(),
      supabase
        .from("lesson_localizations")
        .select("title, summary")
        .eq("lesson_id", lesson.id)
        .eq("language_code", language)
        .eq("translation_status", "published")
        .maybeSingle(),
    ]);
    if (moduleError || translationError || !module) {
      return NextResponse.json(
        { error: "Published lesson content is currently unavailable." },
        { status: 503 }
      );
    }

    const [
      { data: course, error: courseError },
      { data: courseTranslation, error: courseTranslationError },
      { data: moduleTranslation, error: moduleTranslationError },
      { data: sections, error: sectionsError },
    ] = await Promise.all([
      supabase
        .from("courses")
        .select("id, title")
        .eq("id", module.course_id)
        .eq("is_published", true)
        .maybeSingle(),
      supabase
        .from("course_localizations")
        .select("title")
        .eq("course_id", module.course_id)
        .eq("language_code", language)
        .eq("translation_status", "published")
        .maybeSingle(),
      supabase
        .from("module_localizations")
        .select("title")
        .eq("module_id", module.id)
        .eq("language_code", language)
        .eq("translation_status", "published")
        .maybeSingle(),
      supabase
        .from("lesson_sections")
        .select("id, title, content")
        .eq("lesson_id", lesson.id)
        .order("sort_order"),
    ]);
    if (
      courseError ||
      courseTranslationError ||
      moduleTranslationError ||
      sectionsError ||
      !course
    ) {
      return NextResponse.json(
        { error: "Published lesson content is currently unavailable." },
        { status: 503 }
      );
    }
    if (!courseTranslation || !moduleTranslation || !lessonTranslation) {
      return NextResponse.json(
        { error: "This lesson is not available in the selected language." },
        { status: 404 }
      );
    }

    let translatedSections: Array<{ section_id: string; title: string; content: string }> = [];
    if (language !== "en" && sections?.length) {
      const { data, error } = await supabase
        .from("lesson_section_localizations")
        .select("section_id, title, content")
        .in("section_id", sections.map((section) => section.id))
        .eq("language_code", language)
        .eq("translation_status", "published");
      if (error) {
        return NextResponse.json(
          { error: "Published lesson content is currently unavailable." },
          { status: 503 }
        );
      }
      translatedSections = data || [];
    }

    const translationsBySection = new Map(
      translatedSections.map((section) => [section.section_id, section])
    );
    if (language !== "en" && (sections || []).some((section) => !translationsBySection.has(section.id))) {
      return NextResponse.json(
        { error: "This lesson translation is incomplete and is not available yet." },
        { status: 404 }
      );
    }
    const sectionText = (sections || [])
      .map((section) => {
        const translation = translationsBySection.get(section.id);
        return `${translation?.title || section.title}\n${translation?.content || section.content}`;
      })
      .join("\n\n")
      .slice(0, 10000);
    lessonContext = [
      `Course: ${courseTranslation.title || course.title}`,
      `Module: ${moduleTranslation.title || module.title}`,
      `Lesson: ${lessonTranslation.title}`,
      `Summary: ${lessonTranslation.summary}`,
      `Lesson content:\n${sectionText}`,
    ].join("\n\n");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const providerResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${providerKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are Power of Four AI's beginner-friendly learning assistant. Explain clearly and patiently. Answer in ${languageNames[language]} and use the lesson context when supplied. Do not claim that lesson content says something it does not. If the context does not answer the question, say so and provide a careful general explanation.\n\n${lessonContext}`,
          },
          { role: "user", content: question },
        ],
        max_tokens: 600,
        temperature: 0.4,
      }),
      signal: controller.signal,
    });

    if (!providerResponse.ok) {
      console.error("AI provider returned a non-success status.", providerResponse.status);
      return NextResponse.json(
        { error: "The AI Assistant could not respond right now. Please try again later." },
        { status: 502 }
      );
    }

    const result = await providerResponse.json();
    const answer = result?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) {
      console.error("AI provider response did not contain a text answer.");
      return NextResponse.json(
        { error: "The AI Assistant returned an empty answer. Please try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({ answer: answer.trim() });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json(
        { error: "The AI Assistant took too long to respond. Please try again." },
        { status: 504 }
      );
    }
    console.error("AI provider request failed.", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "The AI Assistant could not connect right now. Please try again later." },
      { status: 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
