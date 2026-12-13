
"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function LessonContent() {
  const searchParams = useSearchParams();
  const title = searchParams.get("title") || "Your Lesson";
  const number = Number(searchParams.get("number") || "1");

  return (
    <main style={{ padding: "40px", maxWidth: "900px", margin: "auto" }}>
      <a href="/dashboard">← Back to Dashboard</a>

      <h1 style={{ marginTop: "30px" }}>{title}</h1>

      <p>Welcome to your lesson at Power of Four AI!</p>

      <section style={{
        background: "#f3f7f4",
        padding: "25px",
        borderRadius: "12px",
        marginTop: "25px"
      }}>
       <h2>Lesson 1: What Is Artificial Intelligence?</h2>

<h3>Learning Objectives</h3>
<p>By the end of this lesson, you will be able to:</p>

<ul>
  <li>Explain what Artificial Intelligence (AI) means.</li>
  <li>Identify everyday examples of AI.</li>
  <li>Understand how AI helps people solve problems.</li>
</ul>

<h3>
  {number === 1
    ? "Lesson 1: Understanding Artificial Intelligence"
    : number === 2
    ? "Lesson 2: Examples of AI in Everyday Life"
    : "Lesson 3: Why Is AI Important?"}
</h3>
<p>
  Artificial Intelligence, also called AI, is technology that allows
  computers and machines to perform tasks that normally require
  human intelligence.
</p>

<p>
  These tasks include understanding language, recognizing images,
  finding patterns, and making predictions.
</p>

{number === 1 && (
  <p>
    AI is technology that allows computers to perform tasks
    that normally require human intelligence. It can understand
    language, recognize images, find patterns, and make predictions.
  </p>
)}

{number === 2 && (
  <>
    <h3>Examples of AI in Everyday Life</h3>
    <ul>
      <li>Voice assistants that answer questions.</li>
      <li>Translation tools that translate languages.</li>
      <li>Recommendation systems that suggest videos and music.</li>
      <li>AI chatbots that answer questions and help people learn.</li>
    </ul>
    <p>AI is already part of many everyday activities.</p>
  </>
)}

{number === 3 && (
  <>
    <h3>Why Is AI Important?</h3>
    <p>
      AI helps people save time, analyze information, learn new skills,
      and solve problems. However, AI can make mistakes, so people
      should review important information.
    </p>
  </>
)}
    
<h3>Knowledge Check</h3>

<form
  onSubmit={(e) => {
    e.preventDefault();
    const selected = new FormData(e.currentTarget).get("answer");
    const correct = number === 1 ? "B" : "A";

    alert(
      selected === correct
        ? "Correct! Great job!"
        : "Not quite. Review the lesson and try again."
    );
  }}
>
  <p>
    {number === 1
      ? "What does Artificial Intelligence allow computers to do?"
      : number === 2
      ? "Which is an example of AI in everyday life?"
      : "Why is Artificial Intelligence important?"}
  </p>

  {number === 1 ? (
    <>
      <label><input type="radio" name="answer" value="A" required /> A. Only store pictures.</label><br />
      <label><input type="radio" name="answer" value="B" /> B. Perform tasks that normally require human intelligence.</label><br />
      <label><input type="radio" name="answer" value="C" /> C. Replace every human job.</label>
    </>
  ) : number === 2 ? (
    <>
      <label><input type="radio" name="answer" value="A" required /> A. Translation tools.</label><br />
      <label><input type="radio" name="answer" value="B" /> B. A regular pencil.</label><br />
      <label><input type="radio" name="answer" value="C" /> C. A paper notebook.</label>
    </>
  ) : (
    <>
      <label><input type="radio" name="answer" value="A" required /> A. To make computers replace everyone.</label><br />
      <label><input type="radio" name="answer" value="B" /> B. To help people save time and solve problems.</label><br />
      <label><input type="radio" name="answer" value="C" /> C. To eliminate all human mistakes.</label>
    </>
  )}

  <br />
  <button type="submit">Check Answer</button>
</form>

      </section>

      <button
onClick={() => {
  if (number < 3) {
    window.location.href = `/lesson?title=${encodeURIComponent(title)}&number=${number + 1}`;
  } else {
    window.location.href = "/dashboard";
  }
}}
        style={{
          marginTop: "25px",
          padding: "12px 24px",
          background: "#16845b",
          color: "white",
          border: "none",
          borderRadius: "8px",
          cursor: "pointer"
        }}
      >
{number === 3 ? "Finish Course" : "Next Lesson"}      </button>
    </main>
  );
}
export default function LessonPage() {
  return (
    <Suspense fallback={<p>Loading lesson...</p>}>
      <LessonContent />
    </Suspense>
  );
}