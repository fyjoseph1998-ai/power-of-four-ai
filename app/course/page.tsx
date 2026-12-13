
"use client";

import { useRouter } from "next/navigation";

const lessons = [
  {
    number: 1,
    title: "Understanding Artificial Intelligence",
    description: "Learn what AI means and how computers perform intelligent tasks.",
  },
  {
    number: 2,
    title: "Examples of AI in Everyday Life",
    description: "Discover how AI is used in translation, voice assistants, and chatbots.",
  },
  {
    number: 3,
    title: "Why Is AI Important?",
    description: "Explore the benefits, limitations, and impact of AI.",
  },
];

export default function CoursePage() {
  const router = useRouter();

  return (
    <main style={{ padding: "40px", maxWidth: "850px", margin: "auto" }}>
      <a href="/">← Back to Home</a>

      <h1 style={{ marginTop: "30px" }}>
        Introduction to Artificial Intelligence
      </h1>

      <p>Complete each lesson in order and test your knowledge.</p>

      {lessons.map((lesson) => (
        <section
          key={lesson.number}
          style={{
            background: "#f3f7f4",
            padding: "25px",
            borderRadius: "12px",
            marginTop: "20px",
          }}
        >
          <h2>Lesson {lesson.number}: {lesson.title}</h2>
          <p>{lesson.description}</p>

          <button
            onClick={() =>
              router.push(
                `/lesson?title=${encodeURIComponent(lesson.title)}&number=${lesson.number}`
              )
            }
            style={{
              background: "#16845b",
              color: "white",
              padding: "12px 24px",
              border: "none",
              borderRadius: "8px",
              cursor: "pointer",
            }}
          >
            Start Lesson {lesson.number}
          </button>
        </section>
      ))}
    </main>
  );
}
