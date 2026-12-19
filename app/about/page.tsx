import PublicInfoPage from "@/components/public-info-page";

export default function AboutPage() {
  return (
    <PublicInfoPage
      eyebrow="ABOUT POWER OF FOUR AI"
      title="Learn with purpose. Build skills for life."
      intro="Power of Four AI is a learning platform for developing practical digital, communication, and AI skills through structured, approachable courses."
    >
      <div className="public-about-grid">
        <section className="public-info-panel">
          <h2>Our purpose</h2>
          <p>
            We aim to make useful technology and communication skills easier to
            learn, practice, and apply. The platform brings learning in AI,
            English and communication, computer skills, and productivity
            together in one place.
          </p>
        </section>
        <section className="public-info-panel">
          <h2>Our learning approach</h2>
          <p>
            Courses are organized into modules and lessons so learners can
            progress step by step. Practice activities and assessments help
            reinforce concepts, while course progress helps learners see where
            they are in their learning journey.
          </p>
        </section>
        <section className="public-info-panel public-about-goals">
          <h2>Educational goals</h2>
          <ul>
            <li>Build confidence with everyday computer and internet skills.</li>
            <li>Strengthen English and practical communication.</li>
            <li>Develop a thoughtful understanding of AI and digital tools.</li>
            <li>Apply productivity skills to useful tasks and projects.</li>
          </ul>
        </section>
      </div>
    </PublicInfoPage>
  );
}
