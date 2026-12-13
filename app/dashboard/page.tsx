
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function DashboardPage() {
    const [studentName, setStudentName] = useState("");


useEffect(() => {
  async function loadStudent() {
    const supabase = createClient();
    const { data, error } = await supabase.auth.getUser();

    if (error) {
      console.error(error.message);
      return;
    }

    setStudentName(
      data.user?.user_metadata?.full_name ||
      data.user?.email ||
      "Student"
    );
  }

  loadStudent();
}, []);

  const [activeTab, setActiveTab] = useState("My Courses");
  const [language, setLanguage] = useState("en");

  const courses = [
    {
      title: "Introduction to Artificial Intelligence",
      description: "Learn the foundations of AI.",
      progress: 0,
      lesson: "Lesson 1",
    },
    {
      title: "Computer Skills",
      description: "Build your digital skills.",
      progress: 0,
      lesson: "Lesson 2",
    },
    {
      title: "English Learning",
      description: "Improve your English step by step.",
      progress: 0,
      lesson: "Lesson 1",
    },
  ];

  const lastCourse = courses[0];

  return (
    <main style={{
      minHeight: "100vh",
      background: "#f4f7f5",
      padding: "30px",
      color: "#18352b"
    }}>
      <header style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "15px"
      }}>
        <div>
          <h1 style={{ color: "#126b45" }}>Power of Four AI</h1>
<p>Welcome back, {studentName || "Student"}!</p>        </div>
        <button onClick={() => window.location.href = "/course"}>
          Log out
        </button>
      </header>

      <section style={{
        background: "#126b45",
        color: "white",
        padding: "30px",
        borderRadius: "18px",
        marginTop: "30px"
      }}>
        <h2>Welcome back!</h2>
        <p>Keep learning. Your next step is waiting for you.</p>
        <h3>Continue where you left off</h3>
        <p>{lastCourse.title} — {lastCourse.lesson}</p>
        <button
          onClick={() => setActiveTab("My Courses")}
          style={{
            padding: "12px 20px",
            borderRadius: "8px",
            border: "none",
            cursor: "pointer"
          }}
        >
          Resume Learning
        </button>
      </section>

      <section style={{
        display: "flex",
        gap: "15px",
        flexWrap: "wrap",
        margin: "25px 0"
      }}>
        {[
          ["My Courses", "3"],
          ["Completed Lessons", "12"],
          ["Certificates", "0"]
        ].map(([label, value]) => (
          <div key={label} style={{
            background: "white",
            padding: "22px",
            borderRadius: "12px",
            flex: "1",
            minWidth: "150px"
          }}>
            <h2>{value}</h2>
            <p>{label}</p>
          </div>
        ))}
      </section>

      <nav style={{
        display: "flex",
        gap: "10px",
        flexWrap: "wrap",
        marginBottom: "20px"
      }}>
        {["My Courses", "My Progress", "Quizzes", "Certificates"].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: "12px 18px",
              borderRadius: "8px",
              border: "1px solid #126b45",
              background: activeTab === tab ? "#126b45" : "white",
              color: activeTab === tab ? "white" : "#126b45",
              cursor: "pointer"
            }}
          >
            {tab}
          </button>
        ))}
      </nav>

      <section style={{
        background: "white",
        padding: "25px",
        borderRadius: "15px"
      }}>
        <h2>{activeTab}</h2>

        {activeTab === "My Courses" && courses.map(course => (
          <button
  key={course.title}
  onClick={() => window.location.href = "/lesson?title=" + encodeURIComponent(course.title)}
  style={{
            borderBottom: "1px solid #eee",
            padding: "18px 0"
          }}>
            <h3>{course.title}</h3>
            <p>{course.description}</p>
            <p>{course.lesson} · {course.progress}% complete</p>
            <div style={{
              background: "#e5e7eb",
              height: "9px",
              borderRadius: "10px",
              overflow: "hidden"
            }}>
              <div style={{
                width: `${course.progress}%`,
                background: "#16845b",
                height: "9px"
              }} />
            </div>
          </button>
        ))}

        {activeTab === "My Progress" && (
          <p>Your learning progress will appear here.</p>
        )}

        {activeTab === "Quizzes" && (
          <p>Your available quizzes and exam results will appear here.</p>
        )}

        {activeTab === "Certificates" && (
          <p>Your earned certificates will appear here.</p>
        )}
      </section>
    </main>
  );
}
