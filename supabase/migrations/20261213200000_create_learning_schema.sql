-- DRAFT ONLY. Review assumptions and content before applying.
BEGIN;

CREATE TABLE public.course_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug IN (
    'english-communication',
    'computer-science-it',
    'artificial-intelligence'
  )),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  sort_order smallint NOT NULL UNIQUE CHECK (sort_order BETWEEN 1 AND 3)
);

CREATE TABLE public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.course_categories(id) ON DELETE RESTRICT,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  is_published boolean NOT NULL DEFAULT false,
  certificate_completion_percent smallint NOT NULL DEFAULT 100
    CHECK (certificate_completion_percent BETWEEN 1 AND 100),
  sort_order integer NOT NULL DEFAULT 1 CHECK (sort_order > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.course_localizations (
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  language_code text NOT NULL CHECK (language_code IN ('en', 'pt', 'fr', 'ht', 'es')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  translation_status text NOT NULL DEFAULT 'draft'
    CHECK (translation_status IN ('draft', 'reviewed', 'published')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (course_id, language_code)
);

CREATE TABLE public.modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  slug text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL CHECK (sort_order > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, slug),
  UNIQUE (course_id, sort_order)
);

CREATE TABLE public.module_localizations (
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  language_code text NOT NULL CHECK (language_code IN ('en', 'pt', 'fr', 'ht', 'es')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  translation_status text NOT NULL DEFAULT 'draft'
    CHECK (translation_status IN ('draft', 'reviewed', 'published')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (module_id, language_code)
);

CREATE TABLE public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  slug text NOT NULL,
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL CHECK (sort_order > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (module_id, slug),
  UNIQUE (module_id, sort_order)
);

CREATE TABLE public.lesson_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  section_type text NOT NULL CHECK (
    section_type IN (
      'objective', 'explanation', 'example', 'vocabulary', 'activity',
      'knowledge_check'
    )
  ),
  title text NOT NULL,
  content text NOT NULL,
  sort_order integer NOT NULL CHECK (sort_order > 0),
  UNIQUE (lesson_id, sort_order)
);

CREATE TABLE public.lesson_localizations (
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  language_code text NOT NULL CHECK (language_code IN ('en', 'pt', 'fr', 'ht', 'es')),
  title text NOT NULL,
  summary text NOT NULL,
  narration_transcript text NOT NULL,
  translation_status text NOT NULL DEFAULT 'draft'
    CHECK (translation_status IN ('draft', 'reviewed', 'published')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (lesson_id, language_code)
);

CREATE TABLE public.lesson_section_localizations (
  section_id uuid NOT NULL REFERENCES public.lesson_sections(id) ON DELETE CASCADE,
  language_code text NOT NULL CHECK (language_code IN ('en', 'pt', 'fr', 'ht', 'es')),
  title text NOT NULL,
  content text NOT NULL,
  translation_status text NOT NULL DEFAULT 'draft'
    CHECK (translation_status IN ('draft', 'reviewed', 'published')),
  PRIMARY KEY (section_id, language_code)
);

CREATE TABLE public.lesson_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  media_kind text NOT NULL CHECK (media_kind IN ('video', 'audio', 'subtitle')),
  language_code text NOT NULL CHECK (language_code IN ('en', 'pt', 'fr', 'ht', 'es')),
  source_kind text NOT NULL DEFAULT 'pending'
    CHECK (source_kind IN ('pending', 'storage', 'external')),
  external_url text,
  storage_bucket_id text,
  storage_path text,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (source_kind = 'pending'
      AND external_url IS NULL AND storage_bucket_id IS NULL AND storage_path IS NULL)
    OR
    (source_kind = 'external'
      AND external_url IS NOT NULL AND storage_bucket_id IS NULL AND storage_path IS NULL)
    OR
    (source_kind = 'storage'
      AND external_url IS NULL AND storage_bucket_id = 'lesson-media'
      AND storage_path IS NOT NULL)
  ),
  UNIQUE (lesson_id, media_kind, language_code)
);

-- One assessment model supports section checks, lesson quizzes, module quizzes,
-- and the 70-question course final exam.
CREATE TABLE public.assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_type text NOT NULL CHECK (
    assessment_type IN ('lesson_check', 'lesson_quiz', 'module_quiz', 'final_exam')
  ),
  lesson_id uuid REFERENCES public.lessons(id) ON DELETE CASCADE,
  section_id uuid REFERENCES public.lesson_sections(id) ON DELETE CASCADE,
  module_id uuid REFERENCES public.modules(id) ON DELETE CASCADE,
  course_id uuid REFERENCES public.courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  instructions text NOT NULL DEFAULT '',
  expected_question_count smallint NOT NULL,
  pass_percent smallint NOT NULL DEFAULT 70 CHECK (pass_percent BETWEEN 0 AND 100),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (assessment_type = 'lesson_check'
      AND lesson_id IS NOT NULL AND section_id IS NOT NULL
      AND module_id IS NULL AND course_id IS NULL
      AND expected_question_count >= 1)
    OR
    (assessment_type = 'lesson_quiz'
      AND lesson_id IS NOT NULL AND section_id IS NULL
      AND module_id IS NULL AND course_id IS NULL
      AND expected_question_count BETWEEN 1 AND 20)
    OR
    (assessment_type = 'module_quiz'
      AND module_id IS NOT NULL AND lesson_id IS NULL
      AND section_id IS NULL AND course_id IS NULL
      AND expected_question_count = 10)
    OR
    (assessment_type = 'final_exam'
      AND course_id IS NOT NULL AND lesson_id IS NULL
      AND section_id IS NULL AND module_id IS NULL
      AND expected_question_count = 70)
  )
);

CREATE UNIQUE INDEX assessments_one_section_check
  ON public.assessments(section_id) WHERE assessment_type = 'lesson_check';
CREATE UNIQUE INDEX assessments_one_lesson_quiz
  ON public.assessments(lesson_id) WHERE assessment_type = 'lesson_quiz';
CREATE UNIQUE INDEX assessments_one_module_quiz
  ON public.assessments(module_id) WHERE assessment_type = 'module_quiz';
CREATE UNIQUE INDEX assessments_one_final_exam
  ON public.assessments(course_id) WHERE assessment_type = 'final_exam';

CREATE TABLE public.assessment_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  prompt text NOT NULL,
  options jsonb NOT NULL CHECK (
    CASE
      WHEN jsonb_typeof(options) = 'array'
        THEN jsonb_array_length(options) BETWEEN 2 AND 6
      ELSE false
    END
  ),
  points smallint NOT NULL DEFAULT 1 CHECK (points > 0),
  sort_order smallint NOT NULL CHECK (sort_order BETWEEN 1 AND 70),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, sort_order)
);

CREATE TABLE public.assessment_question_keys (
  question_id uuid PRIMARY KEY REFERENCES public.assessment_questions(id) ON DELETE CASCADE,
  correct_option_index smallint NOT NULL CHECK (correct_option_index >= 0),
  feedback text NOT NULL DEFAULT ''
);

CREATE TABLE public.assessment_question_localizations (
  question_id uuid NOT NULL REFERENCES public.assessment_questions(id) ON DELETE CASCADE,
  language_code text NOT NULL CHECK (language_code IN ('en', 'pt', 'fr', 'ht', 'es')),
  prompt text NOT NULL,
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array'),
  feedback text NOT NULL DEFAULT '',
  translation_status text NOT NULL DEFAULT 'draft'
    CHECK (translation_status IN ('draft', 'reviewed', 'published')),
  PRIMARY KEY (question_id, language_code)
);

CREATE TABLE public.lesson_progress (
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  first_started_at timestamptz NOT NULL DEFAULT now(),
  last_opened_at timestamptz NOT NULL DEFAULT now(),
  open_count integer NOT NULL DEFAULT 1 CHECK (open_count > 0),
  completed_at timestamptz,
  PRIMARY KEY (student_id, lesson_id),
  CHECK (completed_at IS NULL OR completed_at >= first_started_at)
);

CREATE TABLE public.lesson_open_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  opened_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.assessment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'submitted')),
  started_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  score integer,
  max_score integer,
  score_percent smallint,
  passed boolean,
  CHECK (
    (status = 'in_progress' AND submitted_at IS NULL
      AND score IS NULL AND max_score IS NULL
      AND score_percent IS NULL AND passed IS NULL)
    OR
    (status = 'submitted' AND submitted_at IS NOT NULL
      AND score IS NOT NULL AND max_score IS NOT NULL
      AND score_percent BETWEEN 0 AND 100 AND passed IS NOT NULL
      AND score BETWEEN 0 AND max_score)
  )
);

CREATE TABLE public.assessment_attempt_answers (
  attempt_id uuid NOT NULL REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.assessment_questions(id) ON DELETE CASCADE,
  selected_option_index smallint NOT NULL CHECK (selected_option_index >= 0),
  is_correct boolean NOT NULL,
  answered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (attempt_id, question_id)
);

CREATE TABLE public.certificate_eligibility (
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  completion_percent smallint NOT NULL CHECK (completion_percent = 100),
  final_exam_attempt_id uuid NOT NULL
    REFERENCES public.assessment_attempts(id) ON DELETE RESTRICT,
  evaluated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, course_id)
);

CREATE TABLE public.certificate_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'awaiting_payment'
    CHECK (status IN ('awaiting_payment', 'awaiting_admin_review', 'approved', 'rejected')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  admin_note text,
  certificate_storage_path text,
  UNIQUE (student_id, course_id)
);

CREATE TABLE public.certificate_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.certificate_requests(id) ON DELETE CASCADE,
  attempt_number smallint NOT NULL CHECK (attempt_number > 0),
  amount_cents integer NOT NULL DEFAULT 2000 CHECK (amount_cents = 2000),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'paid', 'failed', 'refunded')),
  provider text,
  provider_reference text UNIQUE,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, attempt_number)
);

CREATE TABLE public.ai_assistant_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  context_lesson_id uuid REFERENCES public.lessons(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ai_assistant_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.ai_assistant_threads(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('student', 'assistant')),
  content text NOT NULL CHECK (length(content) BETWEEN 1 AND 20000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX lesson_progress_by_lesson
  ON public.lesson_progress(lesson_id);
CREATE INDEX lesson_open_events_by_student
  ON public.lesson_open_events(student_id, opened_at DESC);
CREATE INDEX assessment_attempts_by_student
  ON public.assessment_attempts(student_id, assessment_id, started_at DESC);
CREATE INDEX certificate_requests_by_status
  ON public.certificate_requests(status, requested_at);

-- Three category rows and course names come from the existing dashboard.
INSERT INTO public.course_categories (id, slug, name, description, sort_order)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'english-communication',
   'English and Communication', 'Build your English and communication skills.', 1),
  ('10000000-0000-4000-8000-000000000002', 'computer-science-it',
   'Computer Science and IT', 'Develop practical computer and technology skills.', 2),
  ('10000000-0000-4000-8000-000000000003', 'artificial-intelligence',
   'Artificial Intelligence (AI)', 'Learn the foundations and applications of AI.', 3);

INSERT INTO public.courses
  (id, category_id, slug, title, description, is_published, sort_order)
VALUES
  ('20000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000001',
   'english-learning', 'English Learning', 'Improve your English step by step.', false, 1),
  ('20000000-0000-4000-8000-000000000002',
   '10000000-0000-4000-8000-000000000002',
   'computer-skills', 'Computer Skills', 'Build your digital skills.', false, 1),
  ('20000000-0000-4000-8000-000000000003',
   '10000000-0000-4000-8000-000000000003',
   'introduction-to-artificial-intelligence',
   'Introduction to Artificial Intelligence', 'Learn the foundations of AI.', false, 1);

INSERT INTO public.course_localizations
  (course_id, language_code, title, description, translation_status)
VALUES
  ('20000000-0000-4000-8000-000000000003','en',
   'Introduction to Artificial Intelligence', 'Learn the foundations of AI.', 'published'),
  ('20000000-0000-4000-8000-000000000003','pt',
   'Introdução à Inteligência Artificial', 'Aprenda os fundamentos da inteligência artificial.', 'draft'),
  ('20000000-0000-4000-8000-000000000003','fr',
   'Introduction à l’intelligence artificielle', 'Découvrez les bases de l’intelligence artificielle.', 'draft'),
  ('20000000-0000-4000-8000-000000000003','ht',
   'Entwodiksyon nan entèlijans atifisyèl', 'Aprann prensip debaz entèlijans atifisyèl.', 'draft'),
  ('20000000-0000-4000-8000-000000000003','es',
   'Introducción a la inteligencia artificial', 'Aprende los fundamentos de la inteligencia artificial.', 'draft');

-- Beginner AI Module 1: five lessons with explanation, example, and a check section.
INSERT INTO public.modules
  (id, course_id, slug, title, description, is_published, sort_order)
VALUES
  ('30000000-0000-4000-8000-000000000001',
   '20000000-0000-4000-8000-000000000003',
   'ai-foundations', 'AI Foundations for Beginners',
   'Learn what AI is, how it learns, where it is used, and how to use it responsibly.',
   true, 1);

INSERT INTO public.module_localizations
  (module_id, language_code, title, description, translation_status)
VALUES
  ('30000000-0000-4000-8000-000000000001','en',
   'AI Foundations for Beginners',
   'Learn what AI is, how it learns, where it is used, and how to use it responsibly.',
   'published'),
  ('30000000-0000-4000-8000-000000000001','pt',
   'Fundamentos de IA para iniciantes',
   'Aprenda o que é IA, como ela aprende, onde é usada e como utilizá-la com responsabilidade.',
   'draft'),
  ('30000000-0000-4000-8000-000000000001','fr',
   'Les bases de l’IA pour débutants',
   'Découvrez ce qu’est l’IA, comment elle apprend, ses usages et son utilisation responsable.',
   'draft'),
  ('30000000-0000-4000-8000-000000000001','ht',
   'Baz IA pou debutan',
   'Aprann kisa IA ye, kijan li aprann, kote yo itilize li ak kijan pou sèvi avè l avèk responsablite.',
   'draft'),
  ('30000000-0000-4000-8000-000000000001','es',
   'Fundamentos de IA para principiantes',
   'Aprende qué es la IA, cómo aprende, dónde se utiliza y cómo usarla responsablemente.',
   'draft');

INSERT INTO public.lessons
  (id, module_id, slug, title, summary, is_published, sort_order)
VALUES
  ('40000000-0000-4000-8000-000000000001',
   '30000000-0000-4000-8000-000000000001', 'what-is-ai',
   'What Is Artificial Intelligence?',
   'Understand a practical definition of AI and distinguish pattern-based software from human thought.',
   true, 1),
  ('40000000-0000-4000-8000-000000000002',
   '30000000-0000-4000-8000-000000000001', 'data-and-patterns',
   'Data and Patterns',
   'Learn how examples and data quality affect the patterns an AI system can use.',
   true, 2),
  ('40000000-0000-4000-8000-000000000003',
   '30000000-0000-4000-8000-000000000001', 'how-ai-learns',
   'How AI Learns',
   'Explore training examples, model evaluation, and why testing matters.',
   true, 3),
  ('40000000-0000-4000-8000-000000000004',
   '30000000-0000-4000-8000-000000000001', 'generative-ai-and-prompts',
   'Generative AI and Prompts',
   'See how generative AI responds to instructions and how clearer prompts help.',
   true, 4),
  ('40000000-0000-4000-8000-000000000005',
   '30000000-0000-4000-8000-000000000001', 'using-ai-responsibly',
   'Using AI Responsibly',
   'Recognize mistakes, bias, privacy risks, and the need for human review.',
   true, 5);

INSERT INTO public.lesson_sections (id, lesson_id, section_type, title, content, sort_order)
VALUES
  ('50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',
   'explanation','Explanation',
   'Artificial intelligence (AI) is software that uses patterns in data to produce a prediction, recommendation, or response. A computer program follows instructions; an AI model also uses patterns learned from examples to handle a task. AI can be useful without understanding the world or having feelings like a person. Different systems are designed for different jobs, such as recognizing speech, suggesting a route, or sorting photos.',
   2),
  ('50000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001',
   'example','Example',
   'A photo app can group pictures that appear to show the same pet. It compares image patterns; it does not understand the pet as a person does.',
   3),
  ('50000000-0000-4000-8000-000000000003','40000000-0000-4000-8000-000000000001',
   'knowledge_check','Knowledge check','Answer the lesson check and the short quiz before moving on.',5),
  ('50000000-0000-4000-8000-000000000004','40000000-0000-4000-8000-000000000002',
   'explanation','Explanation',
   'Data is recorded information, including words, numbers, sounds, or images. An AI model uses examples in its training data to find patterns that may help with a task. The examples matter: missing, incorrect, or unbalanced data can cause unreliable results. Data does not automatically make an answer true; people need to check where it came from and what it leaves out.',
   2),
  ('50000000-0000-4000-8000-000000000005','40000000-0000-4000-8000-000000000002',
   'example','Example',
   'A spam filter can learn from messages marked as spam or not spam. If it sees too few examples of a language, it may perform worse on messages in that language.',
   3),
  ('50000000-0000-4000-8000-000000000006','40000000-0000-4000-8000-000000000002',
   'knowledge_check','Knowledge check','Answer the lesson check and the short quiz before moving on.',5),
  ('50000000-0000-4000-8000-000000000007','40000000-0000-4000-8000-000000000003',
   'explanation','Explanation',
   'Training is the process of adjusting a model using examples so it can find useful patterns. In supervised learning, examples may include labels, such as a photo marked “cat” or “dog.” After training, a separate test set checks whether the model works on new examples. A good test can reveal problems, but it cannot prove that a model will always be correct in every situation.',
   2),
  ('50000000-0000-4000-8000-000000000008','40000000-0000-4000-8000-000000000003',
   'example','Example',
   'To recognize fruit, a model may train on labeled pictures of apples and oranges. A test set of new pictures helps show whether it learned useful patterns rather than memorizing the training pictures.',
   3),
  ('50000000-0000-4000-8000-000000000009','40000000-0000-4000-8000-000000000003',
   'knowledge_check','Knowledge check','Answer the lesson check and the short quiz before moving on.',5),
  ('50000000-0000-4000-8000-000000000010','40000000-0000-4000-8000-000000000004',
   'explanation','Explanation',
   'Generative AI creates new text, images, audio, or other content by using patterns learned during training. It does not retrieve a guaranteed truth for every question; it generates an output that may be useful but may also contain errors. A prompt is the instruction or question you give the system. Clear goals, relevant context, and a requested format can make a response more useful.',
   2),
  ('50000000-0000-4000-8000-000000000011','40000000-0000-4000-8000-000000000004',
   'example','Example',
   'Instead of writing “help me,” a learner can ask “Explain photosynthesis in three simple steps and give one example.” The goal and format make the request clearer.',
   3),
  ('50000000-0000-4000-8000-000000000012','40000000-0000-4000-8000-000000000004',
   'knowledge_check','Knowledge check','Answer the lesson check and the short quiz before moving on.',5),
  ('50000000-0000-4000-8000-000000000013','40000000-0000-4000-8000-000000000005',
   'explanation','Explanation',
   'AI systems can make mistakes, reflect unfair patterns in their data, or produce convincing but incorrect information. These systems may also handle information in ways that are not obvious to a user. Do not enter private or sensitive information unless the service is approved for it. Check important claims with reliable sources, and ask a qualified person when a decision could affect health, safety, money, or rights.',
   2),
  ('50000000-0000-4000-8000-000000000014','40000000-0000-4000-8000-000000000005',
   'example','Example',
   'If an AI suggests a health or financial decision, treat it as information to check, not as a final decision. Ask a qualified person and consult reliable sources.',
   3),
  ('50000000-0000-4000-8000-000000000015','40000000-0000-4000-8000-000000000005',
   'knowledge_check','Knowledge check','Answer the lesson check and the short quiz before moving on.',5);

INSERT INTO public.lesson_sections (id, lesson_id, section_type, title, content, sort_order)
VALUES
  ('50000000-0000-4000-8000-000000000016','40000000-0000-4000-8000-000000000001',
   'objective','Learning objectives',
   'By the end of this lesson, you can: define AI in plain language; name two tasks AI systems can help with; explain why AI is not the same as human thought or feeling.',1),
  ('50000000-0000-4000-8000-000000000017','40000000-0000-4000-8000-000000000001',
   'vocabulary','Key vocabulary',
   'Artificial intelligence (AI): software designed to perform tasks that often use human skills. Model: a computer system that uses learned patterns to produce an output. Output: the result a system produces, such as a label, prediction, or response.',4),
  ('50000000-0000-4000-8000-000000000018','40000000-0000-4000-8000-000000000002',
   'objective','Learning objectives',
   'By the end of this lesson, you can: define data and a pattern; identify examples of data; explain how missing or unbalanced examples can affect an AI result.',1),
  ('50000000-0000-4000-8000-000000000019','40000000-0000-4000-8000-000000000002',
   'vocabulary','Key vocabulary',
   'Data: recorded information used for a task. Pattern: a repeated feature or relationship in examples. Training data: examples used to help a model learn. Data quality: how accurate, relevant, complete, and representative the data is.',4),
  ('50000000-0000-4000-8000-000000000020','40000000-0000-4000-8000-000000000003',
   'objective','Learning objectives',
   'By the end of this lesson, you can: describe training at a high level; distinguish training examples from test examples; explain why testing does not guarantee perfect performance.',1),
  ('50000000-0000-4000-8000-000000000021','40000000-0000-4000-8000-000000000003',
   'vocabulary','Key vocabulary',
   'Training: adjusting a model using examples. Label: a known category or answer attached to an example. Test set: separate examples used to evaluate a model. Generalization: how well a model works on examples it did not train on.',4),
  ('50000000-0000-4000-8000-000000000022','40000000-0000-4000-8000-000000000004',
   'objective','Learning objectives',
   'By the end of this lesson, you can: describe generative AI; define a prompt; improve a vague prompt by adding a goal, context, and requested format.',1),
  ('50000000-0000-4000-8000-000000000023','40000000-0000-4000-8000-000000000004',
   'vocabulary','Key vocabulary',
   'Generative AI: AI that creates new content. Prompt: an instruction or question provided to guide a system. Context: relevant background information. Format: the requested shape of a response, such as a list or short explanation.',4),
  ('50000000-0000-4000-8000-000000000024','40000000-0000-4000-8000-000000000005',
   'objective','Learning objectives',
   'By the end of this lesson, you can: name common AI risks; protect sensitive information; verify high-impact answers and identify when human review is needed.',1),
  ('50000000-0000-4000-8000-000000000025','40000000-0000-4000-8000-000000000005',
   'vocabulary','Key vocabulary',
   'Bias: a systematic unfairness that can affect results. Privacy: control over personal information. Verification: checking a claim with reliable evidence. Human review: a person evaluating an AI output before relying on it.',4);

INSERT INTO public.assessments
  (id, assessment_type, lesson_id, section_id, module_id, course_id,
   title, expected_question_count, pass_percent, is_published)
VALUES
  ('60000000-0000-4000-8000-000000000001','lesson_check',
   '40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000003',
   NULL,NULL,'AI definition check',1,0,true),
  ('60000000-0000-4000-8000-000000000002','lesson_check',
   '40000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000006',
   NULL,NULL,'Data and patterns check',1,0,true),
  ('60000000-0000-4000-8000-000000000003','lesson_check',
   '40000000-0000-4000-8000-000000000003','50000000-0000-4000-8000-000000000009',
   NULL,NULL,'AI learning check',1,0,true),
  ('60000000-0000-4000-8000-000000000004','lesson_check',
   '40000000-0000-4000-8000-000000000004','50000000-0000-4000-8000-000000000012',
   NULL,NULL,'Generative AI check',1,0,true),
  ('60000000-0000-4000-8000-000000000005','lesson_check',
   '40000000-0000-4000-8000-000000000005','50000000-0000-4000-8000-000000000015',
   NULL,NULL,'Responsible AI check',1,0,true),
  ('60000000-0000-4000-8000-000000000011','lesson_quiz',
   '40000000-0000-4000-8000-000000000001',NULL,NULL,NULL,'Lesson 1 Quiz',3,70,true),
  ('60000000-0000-4000-8000-000000000012','lesson_quiz',
   '40000000-0000-4000-8000-000000000002',NULL,NULL,NULL,'Lesson 2 Quiz',3,70,true),
  ('60000000-0000-4000-8000-000000000013','lesson_quiz',
   '40000000-0000-4000-8000-000000000003',NULL,NULL,NULL,'Lesson 3 Quiz',3,70,true),
  ('60000000-0000-4000-8000-000000000014','lesson_quiz',
   '40000000-0000-4000-8000-000000000004',NULL,NULL,NULL,'Lesson 4 Quiz',3,70,true),
  ('60000000-0000-4000-8000-000000000015','lesson_quiz',
   '40000000-0000-4000-8000-000000000005',NULL,NULL,NULL,'Lesson 5 Quiz',3,70,true),
  ('60000000-0000-4000-8000-000000000021','module_quiz',
   NULL,NULL,'30000000-0000-4000-8000-000000000001',NULL,
   'AI Foundations Module 1 Quiz',10,70,true),
  ('60000000-0000-4000-8000-000000000031','final_exam',
   NULL,NULL,NULL,'20000000-0000-4000-8000-000000000003',
   'AI Foundations Final Exam',70,79,true);

INSERT INTO public.assessment_questions (id, assessment_id, prompt, options, sort_order)
VALUES
  ('70000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',
   'Which best describes AI?', '["Software that uses data patterns to produce outputs","A machine that always thinks like a person","A database with no rules"]',1),
  ('70000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000002',
   'What can incomplete data cause?', '["Unreliable results","Perfect predictions","A model that needs no testing"]',1),
  ('70000000-0000-4000-8000-000000000003','60000000-0000-4000-8000-000000000003',
   'Why test a model on separate examples?', '["To check whether it works beyond its training examples","To add labels to every answer","To prevent it from using data"]',1),
  ('70000000-0000-4000-8000-000000000004','60000000-0000-4000-8000-000000000004',
   'What is a prompt?', '["An instruction or question for an AI system","A guarantee that an answer is correct","A type of computer screen"]',1),
  ('70000000-0000-4000-8000-000000000005','60000000-0000-4000-8000-000000000005',
   'What should you do with important AI advice?', '["Verify it with reliable sources or a qualified person","Accept it because it sounds confident","Share private data to improve it"]',1),
  ('70000000-0000-4000-8000-000000000011','60000000-0000-4000-8000-000000000011',
   'Which task can AI help perform?', '["Find patterns in data","Feel emotions exactly like a person","Guarantee every prediction"]',1),
  ('70000000-0000-4000-8000-000000000012','60000000-0000-4000-8000-000000000011',
   'Does AI think and feel like a human?', '["No; it processes patterns and produces outputs","Yes, in every situation","Only when it uses a photo"]',2),
  ('70000000-0000-4000-8000-000000000013','60000000-0000-4000-8000-000000000011',
   'Which is an example of a pattern-based AI task?', '["Grouping similar pet photos","Knowing a pet as a family member","Feeling happy about a picture"]',3),
  ('70000000-0000-4000-8000-000000000014','60000000-0000-4000-8000-000000000012',
   'What is data?', '["Information such as words, numbers, or images","Only a computer password","A guarantee of truth"]',1),
  ('70000000-0000-4000-8000-000000000015','60000000-0000-4000-8000-000000000012',
   'What does a model learn from examples?', '["Patterns that may help produce an output","Human feelings","A promise that it will never err"]',2),
  ('70000000-0000-4000-8000-000000000016','60000000-0000-4000-8000-000000000012',
   'Why does balanced data matter?', '["Unbalanced examples can make results less reliable","It makes a model conscious","It removes the need to test"]',3),
  ('70000000-0000-4000-8000-000000000017','60000000-0000-4000-8000-000000000013',
   'What happens during training?', '["A model adjusts settings to fit patterns in examples","A model becomes a person","A model deletes its examples"]',1),
  ('70000000-0000-4000-8000-000000000018','60000000-0000-4000-8000-000000000013',
   'Why use separate test examples?', '["To check performance on examples not used for training","To hide all model outputs","To guarantee perfect accuracy"]',2),
  ('70000000-0000-4000-8000-000000000019','60000000-0000-4000-8000-000000000013',
   'What is a label in supervised learning?', '["The known category or answer attached to an example","A computer brand","A secret model password"]',3),
  ('70000000-0000-4000-8000-000000000020','60000000-0000-4000-8000-000000000014',
   'What does generative AI do?', '["Produces new content based on learned patterns","Always retrieves a verified fact","Only sorts files"]',1),
  ('70000000-0000-4000-8000-000000000021','60000000-0000-4000-8000-000000000014',
   'What guides a generative AI response?', '["The prompt and learned patterns","A guarantee of truth","The user’s emotions"]',2),
  ('70000000-0000-4000-8000-000000000022','60000000-0000-4000-8000-000000000014',
   'Which prompt is clearest?', '["Explain photosynthesis in three simple steps and give one example","Help me","Say something"]',3),
  ('70000000-0000-4000-8000-000000000023','60000000-0000-4000-8000-000000000015',
   'What is a responsible way to use AI?', '["Check important answers before relying on them","Enter private data into any tool","Assume confident answers are true"]',1),
  ('70000000-0000-4000-8000-000000000024','60000000-0000-4000-8000-000000000015',
   'What is one possible risk of AI?', '["It may repeat unfair patterns from its data","It always knows when data is private","It cannot make mistakes"]',2),
  ('70000000-0000-4000-8000-000000000025','60000000-0000-4000-8000-000000000015',
   'What should you do before sharing sensitive information?', '["Check whether the service is approved for it","Share it to get a faster response","Assume the service deletes it immediately"]',3),
  ('70000000-0000-4000-8000-000000000031','60000000-0000-4000-8000-000000000021',
   'AI systems commonly use data to do what?', '["Feel emotions","Find patterns and produce outputs","Guarantee perfect decisions"]',1),
  ('70000000-0000-4000-8000-000000000032','60000000-0000-4000-8000-000000000021',
   'Which is data?', '["A human feeling","A promise","A collection of labeled pictures"]',2),
  ('70000000-0000-4000-8000-000000000033','60000000-0000-4000-8000-000000000021',
   'What can poor-quality examples lead to?', '["Less reliable results","Perfect accuracy","No need for evaluation"]',3),
  ('70000000-0000-4000-8000-000000000034','60000000-0000-4000-8000-000000000021',
   'What is a model?', '["A human teacher only","A system adjusted to learn patterns from examples","A list of verified answers"]',4),
  ('70000000-0000-4000-8000-000000000035','60000000-0000-4000-8000-000000000021',
   'Why keep test examples separate?', '["To make training data private","To remove all errors","To measure how well a model works on new examples"]',5),
  ('70000000-0000-4000-8000-000000000036','60000000-0000-4000-8000-000000000021',
   'What does generative AI produce?', '["New content based on learned patterns","Guaranteed truth","Only database rows"]',6),
  ('70000000-0000-4000-8000-000000000037','60000000-0000-4000-8000-000000000021',
   'What helps make a prompt useful?', '["Private information","A clear goal and relevant context","An instruction to be vague"]',7),
  ('70000000-0000-4000-8000-000000000038','60000000-0000-4000-8000-000000000021',
   'What is a safe response to a high-impact AI answer?', '["Use it without review","Assume it cannot be biased","Verify it with a reliable source or qualified person"]',8),
  ('70000000-0000-4000-8000-000000000039','60000000-0000-4000-8000-000000000021',
   'How can bias enter an AI system?', '["Patterns in its examples may be incomplete or unfair","Only through the laptop battery","It cannot enter a model"]',9),
  ('70000000-0000-4000-8000-000000000040','60000000-0000-4000-8000-000000000021',
   'Which statement is accurate?', '["AI understands every answer","AI can be useful and still make mistakes","AI never needs human review"]',10);

INSERT INTO public.assessment_question_keys (question_id, correct_option_index, feedback)
VALUES
  ('70000000-0000-4000-8000-000000000001',0,'AI uses patterns in data; it does not think like a person.'),
  ('70000000-0000-4000-8000-000000000002',0,'Incomplete or unbalanced data can reduce reliability.'),
  ('70000000-0000-4000-8000-000000000003',0,'Separate testing checks performance on new examples.'),
  ('70000000-0000-4000-8000-000000000004',0,'A prompt is an instruction or question.'),
  ('70000000-0000-4000-8000-000000000005',0,'Important answers should be checked.'),
  ('70000000-0000-4000-8000-000000000011',0,'Pattern finding is a common AI task.'),
  ('70000000-0000-4000-8000-000000000012',0,'AI processes information; it does not have human feelings.'),
  ('70000000-0000-4000-8000-000000000013',0,'Grouping similar images is a pattern-based task.'),
  ('70000000-0000-4000-8000-000000000014',0,'Data may include words, numbers, images, and more.'),
  ('70000000-0000-4000-8000-000000000015',0,'Models learn patterns from examples.'),
  ('70000000-0000-4000-8000-000000000016',0,'Unbalanced examples may lead to unreliable outputs.'),
  ('70000000-0000-4000-8000-000000000017',0,'Training adjusts a model to fit patterns in examples.'),
  ('70000000-0000-4000-8000-000000000018',0,'Separate examples help test generalization.'),
  ('70000000-0000-4000-8000-000000000019',0,'A label is the known category or answer for an example.'),
  ('70000000-0000-4000-8000-000000000020',0,'Generative AI creates content based on learned patterns.'),
  ('70000000-0000-4000-8000-000000000021',0,'A prompt helps guide the response.'),
  ('70000000-0000-4000-8000-000000000022',0,'A clear goal and requested format make the prompt more specific.'),
  ('70000000-0000-4000-8000-000000000023',0,'Review important information before relying on it.'),
  ('70000000-0000-4000-8000-000000000024',0,'Unfair patterns in examples can influence outputs.'),
  ('70000000-0000-4000-8000-000000000025',0,'Use only services approved for sensitive information.'),
  ('70000000-0000-4000-8000-000000000031',1,'AI commonly finds patterns and produces outputs.'),
  ('70000000-0000-4000-8000-000000000032',2,'Pictures with labels are data examples.'),
  ('70000000-0000-4000-8000-000000000033',0,'Poor-quality examples can make results less reliable.'),
  ('70000000-0000-4000-8000-000000000034',1,'A model is adjusted to learn from examples.'),
  ('70000000-0000-4000-8000-000000000035',2,'Testing on new examples measures generalization.'),
  ('70000000-0000-4000-8000-000000000036',0,'Generative AI produces new content from learned patterns.'),
  ('70000000-0000-4000-8000-000000000037',1,'A clear goal and context help the system respond usefully.'),
  ('70000000-0000-4000-8000-000000000038',2,'High-impact outputs need reliable human review.'),
  ('70000000-0000-4000-8000-000000000039',0,'Incomplete or unfair examples can lead to biased results.'),
  ('70000000-0000-4000-8000-000000000040',1,'AI can help and still make errors.');

-- A complete English 70-question final exam. Final-exam passing is checked
-- against the exact required score of 55 correct answers in submit_assessment.
CREATE TEMP TABLE seed_ai_final_exam (
  question_no smallint PRIMARY KEY,
  prompt text NOT NULL,
  option_a text NOT NULL,
  option_b text NOT NULL,
  option_c text NOT NULL,
  correct_option_index smallint NOT NULL,
  feedback text NOT NULL
) ON COMMIT DROP;

INSERT INTO seed_ai_final_exam
  (question_no, prompt, option_a, option_b, option_c, correct_option_index, feedback)
VALUES
  (1,'What is a useful beginner definition of AI?','Software that uses patterns to produce outputs','A computer that has human feelings','A guarantee that every answer is true',0,'AI uses patterns in data; it does not have human feelings or guarantee correctness.'),
  (2,'Which task can an AI system help with?','Making every decision without review','Finding patterns in examples','Knowing what a person feels',1,'Pattern finding is a common AI task.'),
  (3,'What is an AI output?','The result produced by a system','Only the data used to train it','A rule that prevents all errors',0,'An output may be a label, prediction, recommendation, or response.'),
  (4,'Which statement about AI is accurate?','AI always understands its answer','AI has human emotions when it speaks','AI can perform useful tasks without thinking like a person',2,'AI can produce useful results without human thought or feelings.'),
  (5,'A photo app groups similar pet pictures. What is it likely using?','Image patterns','Human memories','A hand-written story',0,'The app compares patterns in the images.'),
  (6,'A translation tool is an example of software that can use AI to:','Replace every language teacher','Find patterns between languages','Guarantee a perfect translation',1,'AI translation can help, but translations may need review.'),
  (7,'What should you remember about AI predictions?','They are always certain','They are human opinions','They can be wrong',2,'A prediction is an estimate, not a guarantee.'),
  (8,'Which item is not a necessary sign that software is AI?','It uses patterns to make a prediction','It produces an output from data','It has feelings like a person',2,'AI systems do not need feelings to perform a task.'),
  (9,'Which example is a recommendation?','A system suggesting a book based on reading choices','A keyboard storing a typed letter','A screen showing its brightness level',0,'A recommendation is a suggestion based on available information.'),
  (10,'When an AI answer matters, what is a good next step?','Trust it if it sounds confident','Check it against reliable information','Share it without checking',1,'Important outputs should be verified.'),
  (11,'What is data?','Recorded information such as words, numbers, or images','Only a computer password','A result that must be correct',0,'Data is recorded information used for a task.'),
  (12,'What is a pattern in data?','A repeated feature or relationship','A private account password','A promise from a computer',0,'Patterns are repeated features or relationships in examples.'),
  (13,'What can missing examples cause?','More reliable results in every case','Less reliable model results','A model that needs no checks',1,'Missing information may make patterns incomplete.'),
  (14,'Why does accurate data matter?','Incorrect examples can teach misleading patterns','It makes every answer certain','It removes the need for human review',0,'Incorrect examples can lead to incorrect outputs.'),
  (15,'A spam filter learns from messages marked spam or not spam. These labels help it:','Hide all messages','Recognize patterns associated with each category','Know the sender personally',1,'Labels identify known categories for examples.'),
  (16,'Which set includes different kinds of data?','Words, numbers, sounds, and images','Only books','Only passwords',0,'Data can take many forms.'),
  (17,'What does balanced data help with?','Making results more representative','Making models feel empathy','Guaranteeing there are no mistakes',0,'Representative examples can reduce some reliability problems.'),
  (18,'If an AI has few examples from one language, what might happen?','It may work less reliably for that language','It will translate perfectly','It will stop using data',0,'Limited examples can affect performance for underrepresented groups or cases.'),
  (19,'Does data automatically make an answer true?','Yes, all data is correct','No, the source and quality need checking','Only if the data is large',1,'Data quality and source matter; volume alone does not ensure truth.'),
  (20,'What is a label in a dataset?','A known category or answer attached to an example','A computer screen','A type of battery',0,'Labels tell the learner what category an example belongs to.'),
  (21,'What is training in machine learning?','Adjusting a model using examples','Deleting all examples','Asking a person to memorize the answer',0,'Training adjusts a model to learn patterns from examples.'),
  (22,'Why keep test examples separate from training examples?','To check performance on examples the model did not train on','To hide the model from students','To guarantee perfect answers',0,'Separate testing checks how well a model generalizes.'),
  (23,'What is overfitting in simple terms?','A model memorizes training examples but struggles with new ones','A model learns nothing at all','A model becomes a human',0,'Overfitting means a model fits training examples too closely.'),
  (24,'What does generalization describe?','How well a model works on new examples','How many screens a computer has','How quickly a person types',0,'Generalization is performance beyond the training examples.'),
  (25,'Which example is labeled?','A picture tagged as a cat','A blank folder','A number with no context',0,'A label names the known category for an example.'),
  (26,'What is a model in this course?','A system adjusted to use patterns from examples','A list of human emotions','A guarantee of accuracy',0,'A model is a system that learns patterns to produce outputs.'),
  (27,'What does a training process change?','Internal model settings','The meaning of every word','The users identity',0,'Training adjusts a model internal settings.'),
  (28,'What can a test set help reveal?','How a model handles new examples','The models feelings','A guaranteed future result',0,'Tests can reveal performance issues on unseen examples.'),
  (29,'Does passing one test prove a model will never make mistakes?','Yes, one test proves perfection','No, testing provides evidence but not a guarantee','Only if the test is short',1,'Testing is useful evidence, not proof of perfect performance.'),
  (30,'Why should test data differ from training data?','To avoid only measuring memorization','To make the model larger','To remove all labels',0,'Different examples help measure whether a model learned useful patterns.'),
  (31,'What does generative AI do?','Creates new content using learned patterns','Only stores files without changes','Guarantees verified facts',0,'Generative AI produces new content based on learned patterns.'),
  (32,'What is a prompt?','An instruction or question given to guide an AI response','A guarantee that an answer is correct','A type of video file',0,'A prompt guides the system response.'),
  (33,'Which prompt gives the clearest goal?','Help me','Explain photosynthesis in three simple steps for a beginner','Write anything',1,'A specific goal and audience make a prompt clearer.'),
  (34,'What does useful context do in a prompt?','Provides relevant background for the task','Guarantees a correct answer','Replaces checking the result',0,'Relevant context helps the system understand the request.'),
  (35,'How can you ask for a structured response?','Request a format such as a short list','Ask the system to guess','Leave out the task',0,'A requested format helps shape the output.'),
  (36,'Can a well-written prompt guarantee a correct response?','Yes, every time','No, the response still needs review','Only in a long conversation',1,'A prompt helps guide an answer but does not guarantee correctness.'),
  (37,'What should you do if a generated answer includes a claim you do not recognize?','Verify the claim using a reliable source','Repeat it as fact','Assume it is true because it is detailed',0,'Generated content can sound confident and still be incorrect.'),
  (38,'Which is a good way to improve a vague prompt?','Add a goal, relevant context, and desired format','Remove the task','Add private information',0,'Specific instructions usually guide a more useful response.'),
  (39,'What is generative AI output?','New content produced in response to a prompt','Always a verified search result','A human memory',0,'Generated content is not automatically a verified fact.'),
  (40,'What is a safe approach to AI-generated study notes?','Review them and compare important facts with course material','Memorize them without checking','Share personal data to improve them',0,'Review generated study material for errors.'),
  (41,'What is bias in an AI system?','A systematic unfairness that can affect results','A type of computer cable','A guarantee of equal outcomes',0,'Bias can affect outcomes and may reflect patterns in examples.'),
  (42,'How can unfair patterns enter an AI system?','They may be present in the examples or design','Only through a broken monitor','They cannot affect software',0,'Data and design choices can influence model results.'),
  (43,'What should you do before entering sensitive information into an AI service?','Check that the service is approved for that information','Enter it to test the system','Assume it is immediately deleted',0,'Do not share sensitive information without an approved service.'),
  (44,'For a high-impact decision, AI should be treated as:','One source to review with reliable evidence and qualified people','The only decision maker','A replacement for all professional advice',0,'People should review high-impact AI outputs.'),
  (45,'Why verify an important AI answer?','AI can produce plausible but incorrect information','AI answers are always private','Verification makes the model conscious',0,'Plausible wording does not prove that a claim is true.'),
  (46,'What is human review?','A person checking an output before relying on it','A model changing its own label','A computer deleting data',0,'Human review helps identify errors and context the system may miss.'),
  (47,'Which action protects privacy?','Avoid sharing personal details unless the service is approved','Post passwords in a prompt','Use someone elses account',0,'Protect personal and sensitive information.'),
  (48,'What is a reliable way to check a factual claim?','Compare it with trustworthy sources','Count how many times it is repeated','Trust the most confident wording',0,'Use reliable sources rather than confidence or repetition alone.'),
  (49,'What is a responsible use of AI-generated content?','Check accuracy and follow relevant rules before sharing','Claim every output as verified','Ignore permissions and attribution',0,'Responsible use includes checking and respecting applicable rules.'),
  (50,'Who is responsible for a decision made with AI assistance?','The people and organizations making and using the decision','The computer alone','Nobody',0,'People remain responsible for decisions made using AI.'),
  (51,'A music app suggests songs similar to ones you like. This is:','A recommendation based on patterns','Proof the app knows your feelings','A guaranteed perfect choice',0,'Recommendations are suggestions based on available signals.'),
  (52,'A voice assistant turns speech into text. What task is involved?','Recognizing patterns in audio','Feeling the speakers mood with certainty','Printing a photo',0,'Speech recognition identifies patterns in audio.'),
  (53,'A map estimates travel time from traffic. The estimate is:','A prediction that can change','A promise of an exact arrival time','A human memory',0,'Predictions can change as new information becomes available.'),
  (54,'A translation sounds fluent. What should you still consider?','It may contain an error or miss context','It must be perfect','It can never be reviewed',0,'Fluency does not guarantee an accurate translation.'),
  (55,'Which tool may use AI?','A photo app grouping similar images','A plain folder holding a file','A paper notebook',0,'Image grouping can use pattern recognition.'),
  (56,'Is every computer program an AI system?','No, many programs follow fixed instructions only','Yes, every program has feelings','Only programs with a screen',0,'Software can use fixed rules without learning patterns from data.'),
  (57,'A program sorts files by their names using a fixed rule. Is AI required?','No, a simple fixed rule can do this','Yes, every sort uses AI','Only if the files are images',0,'Many tasks can be handled by ordinary software rules.'),
  (58,'What is classification?','Assigning an example to a category','Writing a human biography','Removing all information',0,'Classification places examples into categories.'),
  (59,'What is clustering?','Grouping similar examples without using known labels for each group','Checking a password','Writing a video transcript',0,'Clustering groups similar examples based on patterns.'),
  (60,'What is a prediction?','An estimate about an outcome based on available information','A guaranteed fact about the future','A list of file names',0,'Predictions estimate likely outcomes.'),
  (61,'Which example is generative AI?','A tool creating a draft paragraph from a prompt','A folder displaying its name','A light switch',0,'Generative AI creates content in response to instructions.'),
  (62,'What is supervised learning commonly based on?','Examples paired with known labels','Examples with no information at all','Human feelings stored in a computer',0,'Supervised examples include known labels.'),
  (63,'Why keep track of where data came from?','It helps assess quality, permission, and limitations','It guarantees perfect results','It makes the data private automatically',0,'Knowing the source helps people assess data quality and permitted use.'),
  (64,'What can happen when a test set is too similar to training data?','The evaluation may give an overly optimistic picture','The model gains human understanding','The model can no longer produce outputs',0,'A test set should provide a meaningful check on new examples.'),
  (65,'What should developers consider about representation in data?','Whether important groups and situations are missing','Whether every example has the same file name','Whether the model can feel emotion',0,'Missing representation may create uneven performance.'),
  (66,'Which prompt request is most actionable?','Explain one cause of rain in two beginner-friendly sentences','Tell me something','Do the task somehow',0,'A clear task and response format make a prompt actionable.'),
  (67,'What should you do when an AI answer conflicts with trusted course material?','Pause and investigate using reliable sources','Choose the AI answer automatically','Delete the course material',0,'Conflicting information should be checked.'),
  (68,'How is generating an answer different from retrieving a source?','Generation creates output; retrieval finds existing material','They are always identical','Retrieval means the answer cannot be wrong',0,'Generated text is not the same as a verified source.'),
  (69,'How should you choose whether to use AI for a task?','Consider the task, risks, privacy, and need for review','Use AI for every decision','Choose based only on speed',0,'A suitable tool depends on context and risk.'),
  (70,'Which summary best describes responsible AI use?','Use AI as a helpful tool, protect information, and check important outputs','Trust every output and share private data','Avoid all human review',0,'AI can help while still requiring privacy safeguards and human judgment.');

WITH final_exam_choices AS (
  SELECT *,
    CASE correct_option_index
      WHEN 0 THEN option_a WHEN 1 THEN option_b ELSE option_c
    END AS correct_answer,
    CASE correct_option_index
      WHEN 0 THEN option_b ELSE option_a
    END AS distractor_a,
    CASE correct_option_index
      WHEN 2 THEN option_b ELSE option_c
    END AS distractor_b
  FROM seed_ai_final_exam
)
INSERT INTO public.assessment_questions
  (id, assessment_id, prompt, options, sort_order)
SELECT
  ('70000000-0000-4000-8000-' || lpad((100 + question_no)::text, 12, '0'))::uuid,
  '60000000-0000-4000-8000-000000000031',
  prompt,
  CASE question_no % 3
    WHEN 0 THEN jsonb_build_array(correct_answer, distractor_a, distractor_b)
    WHEN 1 THEN jsonb_build_array(distractor_a, correct_answer, distractor_b)
    ELSE jsonb_build_array(distractor_a, distractor_b, correct_answer)
  END,
  question_no
FROM final_exam_choices
ORDER BY question_no;

INSERT INTO public.assessment_question_keys (question_id, correct_option_index, feedback)
SELECT
  ('70000000-0000-4000-8000-' || lpad((100 + question_no)::text, 12, '0'))::uuid,
  question_no % 3,
  feedback
FROM seed_ai_final_exam
ORDER BY question_no;

WITH reordered_answers AS (
  SELECT
    q.id,
    q.sort_order % 3 AS correct_index,
    q.options ->> k.correct_option_index AS correct_option,
    q.options ->> ((k.correct_option_index + 1) % jsonb_array_length(q.options)) AS distractor_a,
    q.options ->> ((k.correct_option_index + 2) % jsonb_array_length(q.options)) AS distractor_b
  FROM public.assessment_questions q
  JOIN public.assessment_question_keys k ON k.question_id = q.id
  WHERE jsonb_array_length(q.options) = 3
)
UPDATE public.assessment_questions q
SET options = CASE reordered.correct_index
  WHEN 0 THEN jsonb_build_array(reordered.correct_option, reordered.distractor_a, reordered.distractor_b)
  WHEN 1 THEN jsonb_build_array(reordered.distractor_a, reordered.correct_option, reordered.distractor_b)
  ELSE jsonb_build_array(reordered.distractor_a, reordered.distractor_b, reordered.correct_option)
END
FROM reordered_answers reordered
WHERE q.id = reordered.id;

UPDATE public.assessment_question_keys k
SET correct_option_index = q.sort_order % 3
FROM public.assessment_questions q
WHERE q.id = k.question_id AND jsonb_array_length(q.options) = 3;

-- English plus draft narration transcripts for all five supported languages.
INSERT INTO public.lesson_localizations
  (lesson_id, language_code, title, summary, narration_transcript, translation_status)
VALUES
  ('40000000-0000-4000-8000-000000000001','en','What Is Artificial Intelligence?',
   'A practical introduction to AI.',
   'Artificial intelligence, or AI, is software that uses patterns in data to produce a prediction, recommendation, or response. AI does not think or feel like a person. A photo app grouping pictures of the same pet is one example.',
   'published'),
  ('40000000-0000-4000-8000-000000000001','pt','O que é inteligência artificial?',
   'Uma introdução prática à IA.',
   'Inteligência artificial, ou IA, é um programa que usa padrões em dados para produzir uma previsão, recomendação ou resposta. A IA não pensa nem sente como uma pessoa. Um aplicativo que agrupa fotos do mesmo animal é um exemplo.',
   'draft'),
  ('40000000-0000-4000-8000-000000000001','fr','Qu’est-ce que l’intelligence artificielle ?',
   'Une introduction pratique à l’IA.',
   'L’intelligence artificielle, ou IA, est un logiciel qui utilise des régularités dans les données pour produire une prédiction, une recommandation ou une réponse. L’IA ne pense ni ne ressent comme une personne. Une application qui regroupe les photos du même animal en est un exemple.',
   'draft'),
  ('40000000-0000-4000-8000-000000000001','ht','Kisa entèlijans atifisyèl ye?',
   'Yon entwodiksyon pratik sou IA.',
   'Entèlijans atifisyèl, oswa IA, se yon lojisyèl ki sèvi ak modèl nan done pou bay yon prediksyon, yon rekòmandasyon oswa yon repons. IA pa panse ni pa santi menm jan ak yon moun. Yon aplikasyon ki mete foto menm bèt la ansanm se yon egzanp.',
   'draft'),
  ('40000000-0000-4000-8000-000000000001','es','¿Qué es la inteligencia artificial?',
   'Una introducción práctica a la IA.',
   'La inteligencia artificial, o IA, es un programa que usa patrones en los datos para producir una predicción, recomendación o respuesta. La IA no piensa ni siente como una persona. Una aplicación que agrupa fotos de la misma mascota es un ejemplo.',
   'draft'),
  ('40000000-0000-4000-8000-000000000002','en','Data and Patterns',
   'Learn how data examples shape AI results.',
   'Data is information such as words, numbers, or images. A model can learn patterns from examples, but incomplete or unbalanced examples can make its results less reliable. A spam filter, for example, learns from messages labeled spam or not spam.',
   'published'),
  ('40000000-0000-4000-8000-000000000002','pt','Dados e padrões',
   'Veja como os exemplos de dados influenciam os resultados da IA.',
   'Dados são informações como palavras, números ou imagens. Um modelo pode aprender padrões com exemplos, mas exemplos incompletos ou desequilibrados podem tornar os resultados menos confiáveis. Um filtro de spam, por exemplo, aprende com mensagens marcadas como spam ou não spam.',
   'draft'),
  ('40000000-0000-4000-8000-000000000002','fr','Données et régularités',
   'Découvrez comment les exemples de données influencent les résultats de l’IA.',
   'Les données sont des informations comme des mots, des nombres ou des images. Un modèle peut apprendre des régularités à partir d’exemples, mais des exemples incomplets ou déséquilibrés peuvent rendre ses résultats moins fiables. Un filtre antipourriel apprend, par exemple, à partir de messages étiquetés comme indésirables ou non.',
   'draft'),
  ('40000000-0000-4000-8000-000000000002','ht','Done ak modèl',
   'Aprann kijan egzanp done enfliyanse rezilta IA.',
   'Done se enfòmasyon tankou mo, chif oswa imaj. Yon modèl ka aprann modèl nan egzanp, men egzanp ki pa konplè oswa ki pa ekilibre ka fè rezilta yo mwens fyab. Pa egzanp, yon filtè mesaj endezirab aprann nan mesaj yo make kòm endezirab oswa pa endezirab.',
   'draft'),
  ('40000000-0000-4000-8000-000000000002','es','Datos y patrones',
   'Aprende cómo los ejemplos de datos influyen en los resultados de la IA.',
   'Los datos son información como palabras, números o imágenes. Un modelo puede aprender patrones a partir de ejemplos, pero los ejemplos incompletos o desequilibrados pueden hacer que sus resultados sean menos fiables. Por ejemplo, un filtro de correo no deseado aprende de mensajes etiquetados como spam o no spam.',
   'draft'),
  ('40000000-0000-4000-8000-000000000003','en','How AI Learns',
   'Understand training examples and testing.',
   'During training, a model adjusts its internal settings to fit patterns in examples. Developers test it on separate examples to see whether it works beyond the training set. Testing helps reveal mistakes; it does not guarantee perfect results.',
   'published'),
  ('40000000-0000-4000-8000-000000000003','pt','Como a IA aprende',
   'Entenda exemplos de treinamento e testes.',
   'Durante o treinamento, um modelo ajusta suas configurações internas para se adequar a padrões nos exemplos. Os desenvolvedores o testam com exemplos separados para verificar se funciona além dos dados de treinamento. O teste ajuda a revelar erros, mas não garante resultados perfeitos.',
   'draft'),
  ('40000000-0000-4000-8000-000000000003','fr','Comment l’IA apprend',
   'Comprenez les exemples d’entraînement et les tests.',
   'Pendant l’entraînement, un modèle ajuste ses paramètres internes pour repérer des régularités dans les exemples. Les développeurs le testent avec des exemples distincts pour vérifier s’il fonctionne au-delà des données d’entraînement. Les tests révèlent des erreurs, mais ne garantissent pas des résultats parfaits.',
   'draft'),
  ('40000000-0000-4000-8000-000000000003','ht','Kijan IA aprann',
   'Konprann egzanp fòmasyon ak tès.',
   'Pandan fòmasyon, yon modèl ajiste paramèt li yo pou adapte ak modèl ki nan egzanp yo. Devlopè yo teste li ak lòt egzanp pou wè si li mache pi lwen pase done fòmasyon yo. Tès yo ede jwenn erè, men yo pa garanti rezilta pafè.',
   'draft'),
  ('40000000-0000-4000-8000-000000000003','es','Cómo aprende la IA',
   'Comprende los ejemplos de entrenamiento y las pruebas.',
   'Durante el entrenamiento, un modelo ajusta sus parámetros internos para adaptarse a patrones en los ejemplos. Los desarrolladores lo prueban con ejemplos distintos para comprobar si funciona más allá de los datos de entrenamiento. Las pruebas ayudan a detectar errores, pero no garantizan resultados perfectos.',
   'draft'),
  ('40000000-0000-4000-8000-000000000004','en','Generative AI and Prompts',
   'Learn what generative AI creates and how prompts guide it.',
   'Generative AI produces new text, images, or other output from patterns learned during training. A prompt is the instruction or question that guides the output. A clear goal, useful context, and requested format can make a prompt more helpful.',
   'published'),
  ('40000000-0000-4000-8000-000000000004','pt','IA generativa e prompts',
   'Aprenda o que a IA generativa cria e como os prompts a orientam.',
   'A IA generativa produz novos textos, imagens ou outros conteúdos a partir de padrões aprendidos durante o treinamento. Um prompt é a instrução ou pergunta que orienta o resultado. Um objetivo claro, contexto útil e o formato desejado podem tornar o prompt mais eficaz.',
   'draft'),
  ('40000000-0000-4000-8000-000000000004','fr','IA générative et consignes',
   'Découvrez ce que crée l’IA générative et comment les consignes la guident.',
   'L’IA générative produit de nouveaux textes, images ou autres contenus à partir de régularités apprises pendant l’entraînement. Une consigne est l’instruction ou la question qui guide le résultat. Un objectif clair, un contexte utile et un format demandé peuvent améliorer la consigne.',
   'draft'),
  ('40000000-0000-4000-8000-000000000004','ht','IA jeneratif ak enstriksyon',
   'Aprann sa IA jeneratif kreye ak kijan enstriksyon yo gide li.',
   'IA jeneratif pwodui nouvo tèks, imaj oswa lòt rezilta apati modèl li aprann pandan fòmasyon. Yon enstriksyon se kesyon oswa direktiv ki gide rezilta a. Yon objektif klè, bon kontèks ak fòma ou vle a ka fè enstriksyon an pi itil.',
   'draft'),
  ('40000000-0000-4000-8000-000000000004','es','IA generativa y prompts',
   'Aprende qué crea la IA generativa y cómo la guían los prompts.',
   'La IA generativa produce nuevos textos, imágenes u otros resultados a partir de patrones aprendidos durante el entrenamiento. Un prompt es la instrucción o pregunta que guía el resultado. Un objetivo claro, contexto útil y el formato deseado pueden mejorar el prompt.',
   'draft'),
  ('40000000-0000-4000-8000-000000000005','en','Using AI Responsibly',
   'Recognize limitations, privacy concerns, and the need to verify.',
   'AI can make mistakes, repeat unfair patterns, or produce convincing but incorrect information. Avoid entering private information unless the service is approved for it. Verify important answers with reliable sources or a qualified person.',
   'published'),
  ('40000000-0000-4000-8000-000000000005','pt','Usando a IA com responsabilidade',
   'Reconheça limitações, questões de privacidade e a importância de verificar.',
   'A IA pode cometer erros, repetir padrões injustos ou produzir informações convincentes, mas incorretas. Evite inserir informações privadas, a menos que o serviço esteja aprovado para isso. Verifique respostas importantes com fontes confiáveis ou com uma pessoa qualificada.',
   'draft'),
  ('40000000-0000-4000-8000-000000000005','fr','Utiliser l’IA de manière responsable',
   'Comprenez les limites, la confidentialité et l’importance de vérifier.',
   'L’IA peut se tromper, répéter des régularités injustes ou produire des informations convaincantes mais fausses. Évitez de saisir des informations privées, sauf si le service est approuvé pour cela. Vérifiez les réponses importantes auprès de sources fiables ou d’une personne qualifiée.',
   'draft'),
  ('40000000-0000-4000-8000-000000000005','ht','Sèvi ak IA avèk responsablite',
   'Konprann limit yo, vi prive ak enpòtans verifikasyon.',
   'IA ka fè erè, repete modèl ki pa jis, oswa bay enfòmasyon ki sanble konvenkan men ki pa kòrèk. Pa antre enfòmasyon prive sof si sèvis la apwouve pou sa. Verifye repons ki enpòtan yo ak sous ki fyab oswa yon moun ki kalifye.',
   'draft'),
  ('40000000-0000-4000-8000-000000000005','es','Uso responsable de la IA',
   'Reconoce sus límites, la privacidad y la importancia de verificar.',
   'La IA puede equivocarse, repetir patrones injustos o producir información convincente pero incorrecta. Evita introducir información privada a menos que el servicio esté autorizado para ello. Verifica las respuestas importantes con fuentes fiables o con una persona cualificada.',
   'draft');

-- Explicit pending media rows; real URLs/storage paths are added only after assets exist.
INSERT INTO public.lesson_media (lesson_id, media_kind, language_code, source_kind)
SELECT l.id, media.media_kind, locale.language_code, 'pending'
FROM public.lessons l
CROSS JOIN (VALUES ('en'),('pt'),('fr'),('ht'),('es')) AS locale(language_code)
CROSS JOIN (VALUES ('video'),('audio'),('subtitle')) AS media(media_kind)
WHERE l.module_id = '30000000-0000-4000-8000-000000000001';

-- Private storage bucket for uploaded lesson video/audio.
INSERT INTO storage.buckets
  (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('lesson-media', 'lesson-media', false, 500000000,
   ARRAY['video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp4',
     'audio/wav', 'audio/ogg', 'text/vtt']),
  ('certificate-files', 'certificate-files', false, 20000000,
   ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.enforce_course_publish_readiness()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_has_module boolean;
  v_has_final_exam boolean;
BEGIN
  IF NOT NEW.is_published THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.modules m
    WHERE m.course_id = NEW.id
  ) INTO v_has_module;
  IF NOT v_has_module THEN
    RAISE EXCEPTION 'A course needs at least one module before publishing'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.modules m
    LEFT JOIN public.lessons l ON l.module_id = m.id
    WHERE m.course_id = NEW.id AND (NOT m.is_published OR l.id IS NULL OR NOT l.is_published)
  ) THEN
    RAISE EXCEPTION 'Publish every module and lesson before publishing the course'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    WHERE m.course_id = NEW.id
      AND EXISTS (
        SELECT required.section_type
        FROM (VALUES
          ('objective'), ('explanation'), ('example'), ('vocabulary'), ('knowledge_check')
        ) AS required(section_type)
        WHERE NOT EXISTS (
          SELECT 1 FROM public.lesson_sections s
          WHERE s.lesson_id = l.id AND s.section_type = required.section_type
        )
      )
  ) THEN
    RAISE EXCEPTION 'Each lesson needs objectives, teaching content, an example, vocabulary, and a knowledge check'
      USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.course_localizations cl
    WHERE cl.course_id = NEW.id AND cl.language_code = 'en'
      AND cl.translation_status = 'published'
  ) THEN
    RAISE EXCEPTION 'Publish the reviewed English course content before publishing the course'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.modules m
    JOIN public.course_localizations available
      ON available.course_id = m.course_id AND available.translation_status = 'published'
    LEFT JOIN public.module_localizations ml
      ON ml.module_id = m.id AND ml.language_code = available.language_code
    WHERE m.course_id = NEW.id
      AND (ml.module_id IS NULL OR ml.translation_status <> 'published')
  ) THEN
    RAISE EXCEPTION 'Publish module translations for every available course language first'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    JOIN public.course_localizations available
      ON available.course_id = m.course_id AND available.translation_status = 'published'
    LEFT JOIN public.lesson_localizations ll
      ON ll.lesson_id = l.id AND ll.language_code = available.language_code
    WHERE m.course_id = NEW.id
      AND (ll.lesson_id IS NULL OR ll.translation_status <> 'published'
        OR btrim(ll.narration_transcript) = '')
  ) THEN
    RAISE EXCEPTION 'Every lesson needs reviewed titles, summaries, and narration in each available language'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    JOIN public.lesson_sections s ON s.lesson_id = l.id
    JOIN public.course_localizations available
      ON available.course_id = m.course_id
      AND available.translation_status = 'published'
      AND available.language_code <> 'en'
    WHERE m.course_id = NEW.id
      AND NOT EXISTS (
        SELECT 1 FROM public.lesson_section_localizations sl
        WHERE sl.section_id = s.id AND sl.language_code = available.language_code
          AND sl.translation_status = 'published'
      )
  ) THEN
    RAISE EXCEPTION 'Every section needs a reviewed translation for each available non-English language'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.modules m
    JOIN public.lessons l ON l.module_id = m.id
    JOIN public.assessments a ON a.lesson_id = l.id OR a.module_id = m.id
      OR a.course_id = NEW.id
    JOIN public.assessment_questions q ON q.assessment_id = a.id
    JOIN public.course_localizations available
      ON available.course_id = m.course_id
      AND available.translation_status = 'published'
      AND available.language_code <> 'en'
    WHERE m.course_id = NEW.id
      AND NOT EXISTS (
        SELECT 1 FROM public.assessment_question_localizations ql
        WHERE ql.question_id = q.id AND ql.language_code = available.language_code
          AND ql.translation_status = 'published'
      )
  ) THEN
    RAISE EXCEPTION 'Publish reviewed assessment translations for each available non-English language first'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.modules m
    JOIN public.lessons l ON l.module_id = m.id
    CROSS JOIN (VALUES ('video'), ('audio'), ('subtitle')) AS kind(media_kind)
    JOIN public.course_localizations available
      ON available.course_id = m.course_id
      AND available.translation_status = 'published'
    WHERE m.course_id = NEW.id
      AND NOT EXISTS (
        SELECT 1 FROM public.lesson_media lm
        WHERE lm.lesson_id = l.id AND lm.media_kind = kind.media_kind
          AND lm.language_code = available.language_code AND lm.is_published
          AND lm.source_kind <> 'pending'
      )
  ) THEN
    RAISE EXCEPTION 'Every lesson needs real published video, audio, and subtitle assets in each available language'
      USING ERRCODE = '23514';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.assessments a
    WHERE a.course_id = NEW.id AND a.assessment_type = 'final_exam'
  ) INTO v_has_final_exam;
  IF NOT v_has_final_exam THEN
    RAISE EXCEPTION 'A course needs its final exam before publishing'
      USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.assessments a
    WHERE a.course_id = NEW.id AND a.assessment_type = 'final_exam'
      AND a.is_published AND a.expected_question_count = 70
  ) OR EXISTS (
    SELECT 1
    FROM public.modules m
    WHERE m.course_id = NEW.id
      AND NOT EXISTS (
        SELECT 1 FROM public.assessments a
        WHERE a.module_id = m.id AND a.assessment_type = 'module_quiz'
          AND a.is_published AND a.expected_question_count = 10
      )
  ) OR EXISTS (
    SELECT 1
    FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    WHERE m.course_id = NEW.id
      AND (
        NOT EXISTS (
          SELECT 1 FROM public.assessments a
          WHERE a.lesson_id = l.id AND a.assessment_type = 'lesson_quiz'
            AND a.is_published
        )
        OR NOT EXISTS (
          SELECT 1 FROM public.assessments a
          JOIN public.lesson_sections s ON s.id = a.section_id
          WHERE a.lesson_id = l.id AND a.assessment_type = 'lesson_check'
            AND a.is_published AND s.section_type = 'knowledge_check'
        )
      )
  ) THEN
    RAISE EXCEPTION 'Publish the required lesson quizzes, module quiz, and 70-question final exam before publishing the course'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assessments a
    LEFT JOIN public.modules m ON m.id = a.module_id
    LEFT JOIN public.assessment_questions q ON q.assessment_id = a.id
    LEFT JOIN public.assessment_question_keys k ON k.question_id = q.id
    WHERE (a.course_id = NEW.id OR m.course_id = NEW.id
      OR EXISTS (
        SELECT 1 FROM public.lessons l
        JOIN public.modules lm ON lm.id = l.module_id
        WHERE l.id = a.lesson_id AND lm.course_id = NEW.id
      ))
      AND a.is_published
    GROUP BY a.id, a.expected_question_count
    HAVING count(DISTINCT q.id) <> a.expected_question_count
      OR count(DISTINCT k.question_id) <> a.expected_question_count
  ) THEN
    RAISE EXCEPTION 'Every published assessment needs all expected questions and answer keys'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER courses_require_complete_content
  BEFORE INSERT OR UPDATE OF is_published ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.enforce_course_publish_readiness();

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

ALTER TABLE public.course_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_localizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.module_localizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_localizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_section_localizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_question_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_question_localizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_open_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_attempt_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificate_eligibility ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificate_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificate_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_assistant_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_assistant_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view categories"
  ON public.course_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "Students can view published courses"
  ON public.courses FOR SELECT TO authenticated USING (is_published);
CREATE POLICY "Students can view published course translations"
  ON public.course_localizations FOR SELECT TO authenticated
  USING (translation_status = 'published' AND EXISTS (
    SELECT 1 FROM public.courses c
    WHERE c.id = course_localizations.course_id AND c.is_published
  ));
CREATE POLICY "Students can view published modules"
  ON public.modules FOR SELECT TO authenticated
  USING (is_published AND EXISTS (
    SELECT 1 FROM public.courses c
    WHERE c.id = modules.course_id AND c.is_published
  ));
CREATE POLICY "Students can view published module translations"
  ON public.module_localizations FOR SELECT TO authenticated
  USING (translation_status = 'published' AND EXISTS (
    SELECT 1 FROM public.modules m
    JOIN public.courses c ON c.id = m.course_id
    WHERE m.id = module_localizations.module_id
      AND m.is_published AND c.is_published
  ));
CREATE POLICY "Students can view published lessons"
  ON public.lessons FOR SELECT TO authenticated
  USING (is_published AND EXISTS (
    SELECT 1 FROM public.modules m JOIN public.courses c ON c.id = m.course_id
    WHERE m.id = lessons.module_id AND m.is_published AND c.is_published
  ));
CREATE POLICY "Students can view published lesson sections"
  ON public.lesson_sections FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    JOIN public.courses c ON c.id = m.course_id
    WHERE l.id = lesson_sections.lesson_id
      AND l.is_published AND m.is_published AND c.is_published
  ));
CREATE POLICY "Students can view published lesson translations"
  ON public.lesson_localizations FOR SELECT TO authenticated
  USING (translation_status = 'published' AND EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    JOIN public.courses c ON c.id = m.course_id
    WHERE l.id = lesson_localizations.lesson_id
      AND l.is_published AND m.is_published AND c.is_published
  ));
CREATE POLICY "Students can view published section translations"
  ON public.lesson_section_localizations FOR SELECT TO authenticated
  USING (translation_status = 'published' AND EXISTS (
    SELECT 1 FROM public.lesson_sections s
    JOIN public.lessons l ON l.id = s.lesson_id
    JOIN public.modules m ON m.id = l.module_id
    JOIN public.courses c ON c.id = m.course_id
    WHERE s.id = lesson_section_localizations.section_id
      AND l.is_published AND m.is_published AND c.is_published
  ));
CREATE POLICY "Students can view published lesson media"
  ON public.lesson_media FOR SELECT TO authenticated
  USING (is_published AND EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    JOIN public.courses c ON c.id = m.course_id
    WHERE l.id = lesson_media.lesson_id
      AND l.is_published AND m.is_published AND c.is_published
  ));
CREATE POLICY "Students can view published assessments"
  ON public.assessments FOR SELECT TO authenticated
  USING (is_published AND (
    (lesson_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.lessons l
      JOIN public.modules m ON m.id = l.module_id
      JOIN public.courses c ON c.id = m.course_id
      WHERE l.id = assessments.lesson_id
        AND l.is_published AND m.is_published AND c.is_published
    ))
    OR (module_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.modules m JOIN public.courses c ON c.id = m.course_id
      WHERE m.id = assessments.module_id AND m.is_published AND c.is_published
    ))
    OR (course_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.courses c
      WHERE c.id = assessments.course_id AND c.is_published
    ))
  ));
CREATE POLICY "Students can view published assessment questions"
  ON public.assessment_questions FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.assessments a
    WHERE a.id = assessment_questions.assessment_id AND a.is_published
  ));
CREATE POLICY "Students can view published question translations"
  ON public.assessment_question_localizations FOR SELECT TO authenticated
  USING (translation_status = 'published' AND EXISTS (
    SELECT 1 FROM public.assessment_questions q
    JOIN public.assessments a ON a.id = q.assessment_id
    WHERE q.id = assessment_question_localizations.question_id AND a.is_published
  ));

CREATE POLICY "Students can view own lesson progress"
  ON public.lesson_progress FOR SELECT TO authenticated
  USING (student_id = (SELECT auth.uid()));
CREATE POLICY "Students can view own lesson open events"
  ON public.lesson_open_events FOR SELECT TO authenticated
  USING (student_id = (SELECT auth.uid()));
CREATE POLICY "Students can view own assessment attempts"
  ON public.assessment_attempts FOR SELECT TO authenticated
  USING (student_id = (SELECT auth.uid()));
CREATE POLICY "Students can view own certificate eligibility"
  ON public.certificate_eligibility FOR SELECT TO authenticated
  USING (student_id = (SELECT auth.uid()));
CREATE POLICY "Students can view own certificate requests"
  ON public.certificate_requests FOR SELECT TO authenticated
  USING (student_id = (SELECT auth.uid()));
CREATE POLICY "Students can view own certificate payments"
  ON public.certificate_payments FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.certificate_requests r
    WHERE r.id = certificate_payments.request_id
      AND r.student_id = (SELECT auth.uid())
  ));

CREATE POLICY "Students can view own assistant threads"
  ON public.ai_assistant_threads FOR SELECT TO authenticated
  USING (student_id = (SELECT auth.uid()));
CREATE POLICY "Students can delete own assistant threads"
  ON public.ai_assistant_threads FOR DELETE TO authenticated
  USING (student_id = (SELECT auth.uid()));
CREATE POLICY "Students can view own assistant messages"
  ON public.ai_assistant_messages FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.ai_assistant_threads t
    WHERE t.id = ai_assistant_messages.thread_id
      AND t.student_id = (SELECT auth.uid())
  ));

-- Admins can manage curriculum and protected answer keys. Students only have the
-- SELECT policies above; their writes go through ownership-checking RPC functions.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'course_categories', 'courses', 'course_localizations', 'modules',
    'module_localizations', 'lessons', 'lesson_sections',
    'lesson_localizations', 'lesson_section_localizations', 'lesson_media',
    'assessments', 'assessment_questions', 'assessment_question_keys',
    'assessment_question_localizations'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY "Admins manage curriculum" ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())',
      table_name
    );
  END LOOP;
END;
$$;

CREATE POLICY "Admins can inspect student progress"
  ON public.lesson_progress FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admins can inspect lesson opens"
  ON public.lesson_open_events FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admins can inspect assessment attempts"
  ON public.assessment_attempts FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admins can inspect assessment answers"
  ON public.assessment_attempt_answers FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admins can inspect certificate eligibility"
  ON public.certificate_eligibility FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admins can inspect certificate requests"
  ON public.certificate_requests FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admins can inspect certificate payments"
  ON public.certificate_payments FOR SELECT TO authenticated USING (public.is_admin());

CREATE POLICY "Admins manage lesson media objects"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'lesson-media' AND public.is_admin())
  WITH CHECK (bucket_id = 'lesson-media' AND public.is_admin());
CREATE POLICY "Students read published lesson media objects"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'lesson-media' AND EXISTS (
      SELECT 1
      FROM public.lesson_media lm
      JOIN public.lessons l ON l.id = lm.lesson_id
      JOIN public.modules m ON m.id = l.module_id
      JOIN public.courses c ON c.id = m.course_id
      WHERE lm.storage_bucket_id = storage.objects.bucket_id
        AND lm.storage_path = storage.objects.name
        AND lm.is_published AND l.is_published AND m.is_published AND c.is_published
    )
  );
CREATE POLICY "Admins manage certificate objects"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'certificate-files' AND public.is_admin())
  WITH CHECK (bucket_id = 'certificate-files' AND public.is_admin());
CREATE POLICY "Students read own issued certificates"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'certificate-files' AND EXISTS (
      SELECT 1 FROM public.certificate_requests r
      WHERE r.certificate_storage_path = storage.objects.name
        AND r.student_id = (SELECT auth.uid())
        AND r.status = 'approved'
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.course_categories, public.courses, public.course_localizations,
  public.modules, public.module_localizations, public.lessons,
  public.lesson_sections, public.lesson_localizations,
  public.lesson_section_localizations, public.lesson_media, public.assessments,
  public.assessment_questions, public.assessment_question_keys,
  public.assessment_question_localizations
  TO authenticated;
GRANT SELECT ON public.lesson_progress, public.lesson_open_events,
  public.assessment_attempts, public.assessment_attempt_answers,
  public.certificate_eligibility, public.certificate_requests,
  public.certificate_payments, public.ai_assistant_threads,
  public.ai_assistant_messages
  TO authenticated;
GRANT DELETE ON public.ai_assistant_threads TO authenticated;
REVOKE ALL ON public.certificate_payments FROM anon, authenticated;
GRANT SELECT ON public.certificate_payments TO authenticated;

CREATE OR REPLACE FUNCTION public.record_lesson_open(p_lesson_id uuid)
RETURNS public.lesson_progress
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_student_id uuid := auth.uid();
  v_progress public.lesson_progress;
BEGIN
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    JOIN public.courses c ON c.id = m.course_id
    WHERE l.id = p_lesson_id
      AND l.is_published AND m.is_published AND c.is_published
  ) THEN
    RAISE EXCEPTION 'Lesson is not available' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.lesson_open_events (student_id, lesson_id)
  VALUES (v_student_id, p_lesson_id);
  INSERT INTO public.lesson_progress AS current_progress
    (student_id, lesson_id, first_started_at, last_opened_at, open_count)
  VALUES (v_student_id, p_lesson_id, now(), now(), 1)
  ON CONFLICT (student_id, lesson_id) DO UPDATE
    SET last_opened_at = now(),
        open_count = current_progress.open_count + 1
  RETURNING * INTO v_progress;
  RETURN v_progress;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_lesson(p_lesson_id uuid)
RETURNS public.lesson_progress
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_student_id uuid := auth.uid();
  v_progress public.lesson_progress;
BEGIN
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.lesson_progress
  SET completed_at = COALESCE(completed_at, now())
  WHERE student_id = v_student_id AND lesson_id = p_lesson_id
  RETURNING * INTO v_progress;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Open the lesson before completing it' USING ERRCODE = 'P0002';
  END IF;
  RETURN v_progress;
END;
$$;

CREATE OR REPLACE FUNCTION public.start_assessment(p_assessment_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_student_id uuid := auth.uid();
  v_expected integer;
  v_question_count integer;
  v_key_count integer;
  v_attempt_id uuid;
BEGIN
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  SELECT a.expected_question_count INTO v_expected
  FROM public.assessments a
  WHERE a.id = p_assessment_id AND a.is_published
    AND (
      (a.lesson_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.lessons l
        JOIN public.modules m ON m.id = l.module_id
        JOIN public.courses c ON c.id = m.course_id
        WHERE l.id = a.lesson_id AND l.is_published AND m.is_published AND c.is_published
      ))
      OR (a.module_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.modules m JOIN public.courses c ON c.id = m.course_id
        WHERE m.id = a.module_id AND m.is_published AND c.is_published
      ))
      OR (a.course_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.courses c WHERE c.id = a.course_id AND c.is_published
      ))
    );
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assessment is not available' USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*)::integer,
         count(*) FILTER (
           WHERE k.correct_option_index < jsonb_array_length(q.options)
         )::integer
  INTO v_question_count, v_key_count
  FROM public.assessment_questions q
  LEFT JOIN public.assessment_question_keys k ON k.question_id = q.id
  WHERE q.assessment_id = p_assessment_id;

  IF v_question_count <> v_expected OR v_key_count <> v_expected THEN
    RAISE EXCEPTION 'Assessment question count or answer keys are incomplete'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.assessment_attempts (student_id, assessment_id)
  VALUES (v_student_id, p_assessment_id)
  RETURNING id INTO v_attempt_id;
  RETURN v_attempt_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.answer_assessment_question(
  p_attempt_id uuid,
  p_question_id uuid,
  p_selected_option_index smallint,
  p_language_code text DEFAULT 'en'
)
RETURNS TABLE (is_correct boolean, feedback text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_student_id uuid := auth.uid();
  v_assessment_id uuid;
  v_assessment_type text;
  v_options jsonb;
  v_correct_option_index smallint;
  v_feedback text;
  v_is_correct boolean;
BEGIN
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF p_language_code NOT IN ('en', 'pt', 'fr', 'ht', 'es') THEN
    RAISE EXCEPTION 'Unsupported language' USING ERRCODE = '22023';
  END IF;
  SELECT a.assessment_id, s.assessment_type
  INTO v_assessment_id, v_assessment_type
  FROM public.assessment_attempts a
  JOIN public.assessments s ON s.id = a.assessment_id
  WHERE a.id = p_attempt_id AND a.student_id = v_student_id
    AND a.status = 'in_progress'
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assessment attempt is not available' USING ERRCODE = 'P0002';
  END IF;
  SELECT q.options, k.correct_option_index, k.feedback
  INTO v_options, v_correct_option_index, v_feedback
  FROM public.assessment_questions q
  JOIN public.assessment_question_keys k ON k.question_id = q.id
  WHERE q.id = p_question_id AND q.assessment_id = v_assessment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question does not belong to this attempt' USING ERRCODE = '22023';
  END IF;
  IF p_language_code <> 'en' THEN
    SELECT ql.feedback INTO v_feedback
    FROM public.assessment_question_localizations ql
    WHERE ql.question_id = p_question_id
      AND ql.language_code = p_language_code
      AND ql.translation_status = 'published';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Question feedback is not published in the selected language'
        USING ERRCODE = '22023';
    END IF;
  END IF;
  IF p_selected_option_index IS NULL OR p_selected_option_index < 0
     OR p_selected_option_index >= jsonb_array_length(v_options) THEN
    RAISE EXCEPTION 'Invalid answer option' USING ERRCODE = '22023';
  END IF;

  v_is_correct := p_selected_option_index = v_correct_option_index;
  INSERT INTO public.assessment_attempt_answers
    (attempt_id, question_id, selected_option_index, is_correct)
  VALUES (p_attempt_id, p_question_id, p_selected_option_index, v_is_correct)
  ON CONFLICT (attempt_id, question_id) DO UPDATE
    SET selected_option_index = EXCLUDED.selected_option_index,
        is_correct = EXCLUDED.is_correct,
        answered_at = now();
  RETURN QUERY SELECT
    CASE WHEN v_assessment_type = 'final_exam' THEN false ELSE v_is_correct END,
    CASE WHEN v_assessment_type = 'final_exam' THEN '' ELSE COALESCE(v_feedback, '') END;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_assessment(p_attempt_id uuid)
RETURNS public.assessment_attempts
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_student_id uuid := auth.uid();
  v_assessment_id uuid;
  v_expected integer;
  v_question_count integer;
  v_answer_count integer;
  v_score integer;
  v_max_score integer;
  v_percent smallint;
  v_pass_percent smallint;
  v_assessment_type text;
  v_attempt public.assessment_attempts;
BEGIN
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  SELECT a.assessment_id INTO v_assessment_id
  FROM public.assessment_attempts a
  WHERE a.id = p_attempt_id AND a.student_id = v_student_id
    AND a.status = 'in_progress'
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assessment attempt is not available' USING ERRCODE = 'P0002';
  END IF;

  SELECT expected_question_count, pass_percent, assessment_type
  INTO v_expected, v_pass_percent, v_assessment_type
  FROM public.assessments WHERE id = v_assessment_id;
  SELECT count(*)::integer,
         COALESCE(sum(q.points), 0)::integer,
         COALESCE(sum(CASE WHEN a.is_correct THEN q.points ELSE 0 END), 0)::integer
  INTO v_question_count, v_max_score, v_score
  FROM public.assessment_questions q
  LEFT JOIN public.assessment_attempt_answers a
    ON a.question_id = q.id AND a.attempt_id = p_attempt_id
  WHERE q.assessment_id = v_assessment_id;
  SELECT count(*)::integer INTO v_answer_count
  FROM public.assessment_attempt_answers WHERE attempt_id = p_attempt_id;

  IF v_question_count <> v_expected OR v_answer_count <> v_expected OR v_max_score = 0 THEN
    RAISE EXCEPTION 'Answer every assessment question before submitting'
      USING ERRCODE = '23514';
  END IF;
  v_percent := round(v_score * 100.0 / v_max_score)::smallint;

  UPDATE public.assessment_attempts
  SET status = 'submitted', submitted_at = now(),
      score = v_score, max_score = v_max_score, score_percent = v_percent,
      passed = CASE
        WHEN v_assessment_type = 'final_exam' THEN v_score >= 55
        ELSE v_percent >= v_pass_percent
      END
  WHERE id = p_attempt_id AND student_id = v_student_id
  RETURNING * INTO v_attempt;
  RETURN v_attempt;
END;
$$;

CREATE OR REPLACE FUNCTION public.request_certificate(p_course_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_student_id uuid := auth.uid();
  v_total_lessons integer;
  v_completed_lessons integer;
  v_final_attempt_id uuid;
  v_request_id uuid;
  v_request_status text;
  v_next_payment_attempt smallint;
BEGIN
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  SELECT count(*)::integer,
         count(*) FILTER (WHERE lp.completed_at IS NOT NULL)::integer
  INTO v_total_lessons, v_completed_lessons
  FROM public.lessons l
  JOIN public.modules m ON m.id = l.module_id AND m.is_published
  JOIN public.courses c ON c.id = m.course_id AND c.is_published
  LEFT JOIN public.lesson_progress lp
    ON lp.lesson_id = l.id AND lp.student_id = v_student_id
  WHERE c.id = p_course_id AND l.is_published;
  IF v_total_lessons = 0 OR v_completed_lessons <> v_total_lessons THEN
    RAISE EXCEPTION 'Complete every published course lesson first'
      USING ERRCODE = '23514';
  END IF;

  SELECT aa.id INTO v_final_attempt_id
  FROM public.assessment_attempts aa
  JOIN public.assessments a ON a.id = aa.assessment_id
  WHERE aa.student_id = v_student_id AND a.course_id = p_course_id
    AND a.assessment_type = 'final_exam'
    AND aa.status = 'submitted' AND aa.passed
  ORDER BY aa.submitted_at DESC
  LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pass the published final exam first' USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.certificate_eligibility
    (student_id, course_id, completion_percent, final_exam_attempt_id)
  VALUES (v_student_id, p_course_id, 100, v_final_attempt_id)
  ON CONFLICT (student_id, course_id) DO UPDATE
    SET completion_percent = 100,
        final_exam_attempt_id = EXCLUDED.final_exam_attempt_id,
        evaluated_at = now();

  SELECT id, status INTO v_request_id, v_request_status
  FROM public.certificate_requests
  WHERE student_id = v_student_id AND course_id = p_course_id
  FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.certificate_requests (student_id, course_id)
    VALUES (v_student_id, p_course_id)
    RETURNING id, status INTO v_request_id, v_request_status;
  ELSIF v_request_status = 'rejected' THEN
    UPDATE public.certificate_requests
    SET status = 'awaiting_payment', requested_at = now(),
        reviewed_by = NULL, reviewed_at = NULL, admin_note = NULL
    WHERE id = v_request_id
    RETURNING status INTO v_request_status;
  ELSIF v_request_status <> 'awaiting_payment' THEN
    RAISE EXCEPTION 'A certificate request already exists for this course'
      USING ERRCODE = '23505';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.certificate_payments p
    WHERE p.request_id = v_request_id AND p.status IN ('pending', 'processing')
  ) THEN
    SELECT (COALESCE(max(attempt_number), 0) + 1)::smallint
    INTO v_next_payment_attempt
    FROM public.certificate_payments WHERE request_id = v_request_id;
    INSERT INTO public.certificate_payments
      (request_id, attempt_number, amount_cents, currency, status)
    VALUES (v_request_id, v_next_payment_attempt, 2000, 'USD', 'pending');
  END IF;
  RETURN v_request_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_certificate_request(
  p_request_id uuid,
  p_decision text,
  p_admin_note text DEFAULT NULL
)
RETURNS public.certificate_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_request public.certificate_requests;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_request
  FROM public.certificate_requests
  WHERE id = p_request_id
  FOR UPDATE;
  IF NOT FOUND OR v_request.status <> 'awaiting_admin_review' THEN
    RAISE EXCEPTION 'Request is not awaiting administrator review'
      USING ERRCODE = 'P0002';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.certificate_payments p
    WHERE p.request_id = p_request_id AND p.status = 'paid'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.certificate_eligibility e
    WHERE e.student_id = v_request.student_id AND e.course_id = v_request.course_id
  ) THEN
    RAISE EXCEPTION 'Verified payment and eligibility are required'
      USING ERRCODE = '23514';
  END IF;
  UPDATE public.certificate_requests
  SET status = p_decision, reviewed_by = auth.uid(),
      reviewed_at = now(), admin_note = p_admin_note
  WHERE id = p_request_id
  RETURNING * INTO v_request;
  RETURN v_request;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_certificate_payment_status(
  p_request_id uuid,
  p_status text,
  p_provider text,
  p_provider_reference text
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_payment public.certificate_payments;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Payment webhook service access required'
      USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('processing', 'paid', 'failed', 'refunded')
     OR NULLIF(btrim(p_provider), '') IS NULL
     OR NULLIF(btrim(p_provider_reference), '') IS NULL THEN
    RAISE EXCEPTION 'Invalid payment event'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_payment
  FROM public.certificate_payments
  WHERE request_id = p_request_id
  ORDER BY attempt_number DESC
  LIMIT 1
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment request was not found'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_payment.status = 'paid' AND p_status <> 'paid' THEN
    RAISE EXCEPTION 'A completed payment cannot be downgraded'
      USING ERRCODE = '23514';
  END IF;

  UPDATE public.certificate_payments
  SET status = p_status,
      provider = p_provider,
      provider_reference = p_provider_reference,
      paid_at = CASE WHEN p_status = 'paid' THEN COALESCE(paid_at, now()) ELSE paid_at END
  WHERE id = v_payment.id;

  IF p_status = 'paid' THEN
    UPDATE public.certificate_requests
    SET status = 'awaiting_admin_review'
    WHERE id = p_request_id AND status = 'awaiting_payment';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.issue_certificate(
  p_request_id uuid,
  p_storage_path text
)
RETURNS public.certificate_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_request public.certificate_requests;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  IF p_storage_path IS NULL
     OR p_storage_path NOT LIKE p_request_id::text || '/%'
     OR NOT EXISTS (
       SELECT 1 FROM storage.objects o
       WHERE o.bucket_id = 'certificate-files' AND o.name = p_storage_path
     ) THEN
    RAISE EXCEPTION 'Upload a certificate file for this request before issuing it'
      USING ERRCODE = '23514';
  END IF;
  UPDATE public.certificate_requests
  SET certificate_storage_path = p_storage_path
  WHERE id = p_request_id AND status = 'approved'
  RETURNING * INTO v_request;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only an approved certificate request can be issued'
      USING ERRCODE = '23514';
  END IF;
  RETURN v_request;
END;
$$;

REVOKE ALL ON FUNCTION public.record_lesson_open(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.complete_lesson(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.start_assessment(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.answer_assessment_question(uuid, uuid, smallint, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_assessment(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.request_certificate(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_certificate_request(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_certificate_payment_status(uuid, text, text, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.issue_certificate(uuid, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.record_lesson_open(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_lesson(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_assessment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.answer_assessment_question(uuid, uuid, smallint, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_assessment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_certificate(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_certificate_request(uuid, text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_certificate_payment_status(uuid, text, text, text)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.issue_certificate(uuid, text) TO authenticated;

COMMIT;
