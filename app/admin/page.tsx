
export default function AdminPage() {
  return (
    <main style={{ padding: "40px", fontFamily: "Arial" }}>
      <h1>Admin Dashboard</h1>
      <p>Welcome! Manage your AI Learning Hub platform.</p>

      <hr />

      <h2>Course Management</h2>
      <input placeholder="Course title" />
      <br /><br />
      <textarea placeholder="Course description" />
      <br /><br />
      <button>Add Course</button>

      <hr />

      <h2>Upload a Lesson</h2>
      <input placeholder="Lesson title" />
      <br /><br />
      <input type="file" accept="video/*" />
      <br /><br />
      <button>Save Lesson</button>

      <hr />

      <h2>Create a Quiz or Exam</h2>
      <input placeholder="Quiz or exam title" />
      <br /><br />
      <textarea placeholder="Write your question here" />
      <br /><br />
      <input placeholder="Correct answer" />
      <br /><br />
      <button>Create Quiz</button>

      <hr />

      <h2>Student Management</h2>
      <p>Student accounts and progress will appear here.</p>
    </main>
  );
}

