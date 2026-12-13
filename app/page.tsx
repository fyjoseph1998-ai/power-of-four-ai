
"use client";

import { useState } from "react";

const translations = {
  pt: {
    language: "Idioma",
    overview: "Visão geral",
    courses: "Meus cursos",
    quizzes: "Quizzes e provas",
    progress: "Meu progresso",
    certificates: "Certificados",
    welcome: "Olá! Vamos aprender hoje?",
    subtitle: "Continue seus estudos e avance no seu ritmo.",
    hero: "Aprenda algo novo.",
    future: "Construa o futuro.",
    description: "Conhecimento, prática e tecnologia em um só lugar.",
    explore: "Explorar aulas",
    available: "CURSOS DISPONÍVEIS",
    yourProgress: "SEU PROGRESSO",
    studyTime: "TEMPO DE ESTUDO",
    completed: "QUIZZES CONCLUÍDOS",
    learning: "SUA TRILHA DE APRENDIZADO",
    continue: "Continue aprendendo",
    all: "Ver todos os cursos",
    open: "Abrir curso",
    lessons: "aulas",
    back: "Voltar aos cursos",
    selectLesson: "Escolha uma aula",
    lessonContent: "Conteúdo da aula",
    start: "Começar aula",
    next: "Próxima aula",
    beginner: "Iniciante",
    practice: "Prática",
    nextStep: "PRÓXIMA ETAPA",
    quizTitle: "Quizzes e avaliações",
    quizDescription: "Responda às perguntas e acompanhe sua evolução.",
    achievements: "SUAS CONQUISTAS",
    certificateDescription: "Seus certificados serão liberados após concluir os requisitos.",
    demo: "Área demonstrativa",
    footer: "Protótipo inicial · Seus dados ainda não são salvos."
  },
  en: {
    language: "Language",
    overview: "Overview",
    courses: "My courses",
    quizzes: "Quizzes and tests",
    progress: "My progress",
    certificates: "Certificates",
    welcome: "Hello! Ready to learn today?",
    subtitle: "Continue studying and progress at your own pace.",
    hero: "Learn something new.",
    future: "Build the future.",
    description: "Knowledge, practice, and technology in one place.",
    explore: "Explore lessons",
    available: "AVAILABLE COURSES",
    yourProgress: "YOUR PROGRESS",
    studyTime: "STUDY TIME",
    completed: "COMPLETED QUIZZES",
    learning: "YOUR LEARNING PATH",
    continue: "Keep learning",
    all: "View all courses",
    open: "Open course",
    lessons: "lessons",
    back: "Back to courses",
    selectLesson: "Choose a lesson",
    lessonContent: "Lesson content",
    start: "Start lesson",
    next: "Next lesson",
    beginner: "Beginner",
    practice: "Practice",
    nextStep: "NEXT STEP",
    quizTitle: "Quizzes and assessments",
    quizDescription: "Answer questions and track your progress.",
    achievements: "YOUR ACHIEVEMENTS",
    certificateDescription: "Your certificates will be available after completing the requirements.",
    demo: "Demo area",
    footer: "Initial prototype · Your data is not saved yet."
  },
  ht: {
    language: "Lang",
    overview: "Apèsi jeneral",
    courses: "Kou mwen yo",
    quizzes: "Egzamen ak tès",
    progress: "Pwogrè mwen",
    certificates: "Sètifika",
    welcome: "Bonjou! Ann aprann jodi a?",
    subtitle: "Kontinye etid ou epi avanse nan pwòp rit ou.",
    hero: "Aprann yon nouvo bagay.",
    future: "Konstwi lavni an.",
    description: "Konesans, pratik ak teknoloji nan yon sèl kote.",
    explore: "Dekouvri leson yo",
    available: "KOU KI DISPONIB",
    yourProgress: "PWOGRÈ OU",
    studyTime: "TAN ETID",
    completed: "TÈS KI FINI",
    learning: "CHEMEN APRANTISAJ OU",
    continue: "Kontinye aprann",
    all: "Gade tout kou yo",
    open: "Louvri kou a",
    lessons: "leson",
    back: "Retounen nan kou yo",
    selectLesson: "Chwazi yon leson",
    lessonContent: "Kontni leson an",
    start: "Kòmanse leson an",
    next: "Pwochen leson",
    beginner: "Debitan",
    practice: "Pratik",
    nextStep: "PWOCHEN ETAP",
    quizTitle: "Tès ak evalyasyon",
    quizDescription: "Reponn kesyon yo epi swiv pwogrè ou.",
    achievements: "REYISIT OU YO",
    certificateDescription: "Ou ap jwenn sètifika ou apre ou fin ranpli kondisyon yo.",
    demo: "Zòn demonstrasyon",
    footer: "Premye modèl la · Done ou yo poko anrejistre."
  }
};

const courses = [
  {
    number: "01",
    titles: {
      pt: "Introdução à Inteligência Artificial",
      en: "Introduction to Artificial Intelligence",
      ht: "Entwodiksyon nan entèlijans atifisyèl"
    },
    details: {
      pt: "Comece do zero e entenda os conceitos essenciais.",
      en: "Start from zero and understand the essential concepts.",
      ht: "Kòmanse depi nan baz la epi konprann prensip esansyèl yo."
    },
    lessons: [
      {
        pt: "O que é Inteligência Artificial?",
        en: "What is Artificial Intelligence?",
        ht: "Kisa entèlijans atifisyèl ye?",
        content: {
          pt: "A Inteligência Artificial (IA) é uma tecnologia que permite que computadores realizem tarefas que normalmente exigem inteligência humana, como responder perguntas, reconhecer imagens e ajudar a resolver problemas.",
          en: "Artificial Intelligence (AI) is technology that allows computers to perform tasks that normally require human intelligence, such as answering questions, recognizing images, and helping solve problems.",
          ht: "Entèlijans atifisyèl (IA) se yon teknoloji ki pèmèt òdinatè fè travay ki nòmalman mande entèlijans moun, tankou reponn kesyon, rekonèt imaj epi ede rezoud pwoblèm."
        }
      },
      {
        pt: "Como a IA funciona?",
        en: "How does AI work?",
        ht: "Kijan IA fonksyone?",
        content: {
          pt: "A IA utiliza dados e modelos matemáticos para identificar padrões e produzir respostas. Ela pode melhorar seu desempenho por meio de treinamento.",
          en: "AI uses data and mathematical models to identify patterns and produce responses. It can improve its performance through training.",
          ht: "IA itilize done ak modèl matematik pou idantifye modèl epi bay repons. Li kapab amelyore pèfòmans li atravè fòmasyon."
        }
      },
      {
        pt: "Onde encontramos IA?",
        en: "Where do we find AI?",
        ht: "Ki kote nou jwenn IA?",
        content: {
          pt: "Encontramos IA em assistentes virtuais, tradutores, aplicativos, ferramentas de pesquisa, sistemas de recomendação e muitas outras tecnologias.",
          en: "We find AI in virtual assistants, translators, apps, search tools, recommendation systems, and many other technologies.",
          ht: "Nou jwenn IA nan asistan vityèl, tradiktè, aplikasyon, zouti rechèch ak anpil lòt teknoloji."
        }
      },
      {
        pt: "Vantagens e cuidados",
        en: "Benefits and precautions",
        ht: "Avantaj ak prekosyon",
        content: {
          pt: "A IA pode economizar tempo e ajudar no aprendizado. Porém, é importante verificar as informações e proteger seus dados pessoais.",
          en: "AI can save time and support learning. However, it is important to verify information and protect your personal data.",
          ht: "IA kapab fè ou ekonomize tan epi ede ou aprann. Men, li enpòtan pou verifye enfòmasyon yo epi pwoteje done pèsonèl ou."
        }
      }
    ]
  },
  {
    number: "02",
    titles: {
      pt: "Dominando o ChatGPT",
      en: "Mastering ChatGPT",
      ht: "Aprann itilize ChatGPT"
    },
    details: {
      pt: "Aprenda a conversar com a IA e obter respostas melhores.",
      en: "Learn how to communicate with AI and get better answers.",
      ht: "Aprann kijan pou pale ak IA epi jwenn pi bon repons."
    },
    lessons: [
      {
        pt: "Conhecendo o ChatGPT",
        en: "Getting to know ChatGPT",
        ht: "Dekouvri ChatGPT",
        content: {
          pt: "ChatGPT é uma ferramenta de inteligência artificial que pode responder perguntas, explicar assuntos, ajudar a escrever e organizar ideias.",
          en: "ChatGPT is an artificial intelligence tool that can answer questions, explain topics, help with writing, and organize ideas.",
          ht: "ChatGPT se yon zouti entèlijans atifisyèl ki kapab reponn kesyon, eksplike sijè, ede ekri epi òganize lide."
        }
      },
      {
        pt: "Como fazer perguntas",
        en: "How to ask questions",
        ht: "Kijan pou poze kesyon",
        content: {
          pt: "Faça perguntas claras e explique o que você precisa. Quanto mais contexto relevante você fornecer, melhor poderá ser a resposta.",
          en: "Ask clear questions and explain what you need. The more relevant context you provide, the better the answer may be.",
          ht: "Poze kesyon ki klè epi eksplike sa ou bezwen. Plis ou bay detay ki itil, se plis repons lan kapab bon."
        }
      }
    ]
  },
  {
    number: "03",
    titles: {
      pt: "Engenharia de prompts",
      en: "Prompt Engineering",
      ht: "Teknik pou ekri bon enstriksyon",
    },
    details: {
      pt: "Transforme suas ideias em instruções claras e eficazes.",
      en: "Turn your ideas into clear and effective instructions.",
      ht: "Transfòme lide ou yo an enstriksyon ki klè epi efikas."
    },
    lessons: [
      {
        pt: "O que é um prompt?",
        en: "What is a prompt?",
        ht: "Kisa yon prompt ye?",
        content: {
          pt: "Um prompt é uma instrução ou pergunta que você envia a uma ferramenta de IA para orientar a resposta.",
          en: "A prompt is an instruction or question you send to an AI tool to guide its response.",
          ht: "Yon prompt se yon enstriksyon oswa kesyon ou voye bay yon zouti IA pou gide repons li."
        }
      },
      {
        pt: "Escrevendo prompts melhores",
        en: "Writing better prompts",
        ht: "Ekri pi bon prompt",
        content: {
          pt: "Explique seu objetivo, forneça contexto e diga qual formato de resposta deseja.",
          en: "Explain your goal, provide context, and specify the response format you want.",
          ht: "Eksplike objektif ou, bay detay epi di ki fòm repons ou vle jwenn."
        }
      }
    ]
  }
];

export default function Home() {
  const [language, setLanguage] = useState<"pt" | "en" | "ht">("pt");
  const [selectedCourse, setSelectedCourse] = useState<number | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<number | null>(null);

  const t = translations[language];

  const course = courses.find(
    (item) => item.number === selectedCourse?.toString().padStart(2, "0")
  );

  function openCourse(number: string) {
    setSelectedCourse(Number(number));
    setSelectedLesson(null);
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brandMark">AI</span>
          <span>Learning Hub</span>
        </div>

        <div className="menuLabel">MENU PRINCIPAL</div>
        <a className="nav active" href="#inicio">▦ <span>{t.overview}</span></a>
        <a className="nav" href="#cursos">▤ <span>{t.courses}</span></a>
        <a className="nav" href="#quizzes">✓ <span>{t.quizzes}</span></a>
        <a className="nav" href="#progresso">◷ <span>{t.progress}</span></a>
        <a className="nav" href="#certificados">♧ <span>{t.certificates}</span></a>

        <div className="sidebarBottom">
          <div className="avatar">F</div>
          <div><b>{t.demo}</b><small>Perfil de aluno</small></div>
        </div>
        <a className="nav" href="/login">Login</a>
<a className="nav" href="/register">Create Account</a>
      </aside>

      <section className="content" id="inicio">
        <header className="topbar">
          <div>
            <span className="eyebrow">POWER OF FOUR AI</span>
            <h1>{t.welcome}</h1>
            <p>{t.subtitle}</p>
          </div>

          <div className="topActions">
            <label>
              {t.language}{" "}
              <select
                value={language}
                onChange={(event) =>
                  setLanguage(event.target.value as "pt" | "en" | "ht")
                }
              >
                <option value="pt">🇧🇷 Português</option>
                <option value="en">🇺🇸 English</option>
                <option value="ht">🇭🇹 Kreyòl Ayisyen</option>
              </select>
            </label>
            <div className="avatar">A</div>
          </div>
        </header>

        <section className="hero">
          <div>
            <span className="heroKicker">WELCOME TO AI LEARNING HUB</span>
            <h2>{t.hero}<br /><em>{t.future}</em></h2>
            <p>{t.description}</p>
            <a className="primary" href="#cursos">{t.explore} <span>→</span></a>
          </div>
          <div className="orb" aria-hidden="true">
            <div className="orbCore">AI</div>
            <i>✦</i><b>01</b>
          </div>
        </section>

        <section className="stats" id="progresso">
          <article className="stat"><span>{t.available}</span><strong>03</strong><small>Learning Hub</small></article>
          <article className="stat"><span>{t.yourProgress}</span><strong>25%</strong><small>Demonstration</small></article>
          <article className="stat"><span>{t.studyTime}</span><strong>--</strong><small>Not activated yet</small></article>
          <article className="stat"><span>{t.completed}</span><strong>--</strong><small>Not activated yet</small></article>
        </section>

        <section className="sectionHead" id="cursos">
          <div>
            <span className="eyebrow">{t.learning}</span>
            <h2>{selectedCourse ? course?.titles[language] : t.continue}</h2>
          </div>
          {selectedCourse && (
            <button className="courseButton" onClick={() => {
              setSelectedCourse(null);
              setSelectedLesson(null);
            }}>
              ← {t.back}
            </button>
          )}
        </section>

        {!selectedCourse && (
          <section className="courseGrid">
            {courses.map((item) => (
              <article className="course" key={item.number}>
                <div className="courseTop">
                  <span className="courseNum">{item.number}</span>
                  <span className="tag">{item.number === "03" ? t.practice : t.beginner}</span>
                </div>
                <h3>{item.titles[language]}</h3>
                <p>{item.details[language]}</p>
                <div className="courseMeta">
                  <span>{item.lessons.length} {t.lessons}</span>
                </div>
                <button className="courseButton" onClick={() => openCourse(item.number)}>
                  {t.open} <span>→</span>
                </button>
              </article>
            ))}
          </section>
        )}

        {selectedCourse && course && (
          <section className="courseGrid">
            <article className="panel">
              <span className="eyebrow">{t.selectLesson}</span>
              {course.lessons.map((lesson, index) => (
                <button
                  key={index}
                  className="courseButton"
                  style={{ display: "block", width: "100%", marginTop: "12px", textAlign: "left" }}
                  onClick={() => setSelectedLesson(index)}
                >
                  {index + 1}. {lesson[language]}
                </button>
              ))}
            </article>

            <article className="panel">
              <span className="eyebrow">{t.lessonContent}</span>
              {selectedLesson === null ? (
                <p>{t.selectLesson}</p>
              ) : (
                <>
                  <h3>{course.lessons[selectedLesson][language]}</h3>
                  <p>{course.lessons[selectedLesson].content[language]}</p>
                  <button
                    className="courseButton"
                    onClick={() => setSelectedLesson(
                      Math.min(selectedLesson + 1, course.lessons.length - 1)
                    )}
                  >
                    {t.next} →
                  </button>
                </>
              )}
            </article>
          </section>
        )}

        <section className="bottomGrid">
          <article className="panel" id="quizzes">
            <span className="eyebrow">{t.nextStep}</span>
            <h3>{t.quizTitle}</h3>
            <p>{t.quizDescription}</p>
            <span className="coming">Coming soon</span>
          </article>
          <article className="panel" id="certificados">
            <span className="eyebrow">{t.achievements}</span>
            <h3>{t.certificates}</h3>
            <p>{t.certificateDescription}</p>
            <span className="coming">Coming soon</span>
          </article>
        </section>

        <footer>Power of Four AI · {t.footer}</footer>
      </section>
    </main>
  );
}
