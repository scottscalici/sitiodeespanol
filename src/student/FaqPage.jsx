import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getCachedCollection } from '../utils/firestoreCache';
import { renderFormattedText } from '../utils/formattedText';
import { STATUS_COLOR } from '../components/evaluacion/boardStyles';
import { LETTERS, PRIZES, SECONDS } from '../utils/cartero';

// Grading breakdown data lives here as plain config, not hardcoded into the
// JSX below — makes it obvious at a glance that the two courses' categories
// are independent lists, and keeps the (not-quite-identical) S2/S4 wording
// for "Trabajo de Clase" and "Dominio" from drifting apart by accident if
// one gets edited later without the other.
const GRADING = {
  s2: {
    label: 'Spanish 2 (S2)',
    categories: [
      {
        name: 'Evaluaciones',
        weight: 35,
        desc: 'Quizzes and tests. Both are recorded in the gradebook the same way, but tests are weighted more heavily than quizzes.',
      },
      {
        name: 'Dominio',
        weight: 25,
        desc: 'All of your assigned Learning Paths (Rutas de Aprendizaje). This grade is based only on completing the path — not on your score within each segment.',
      },
      {
        name: 'Español Práctico',
        weight: 20,
        desc: 'Speaking, listening, reading, and writing activities.',
      },
      {
        name: 'Trabajo de Clase',
        weight: 10,
        desc: 'Classwork — the warm-ups and other practice activities that show up on this website. Verb conjugations in the warm-up and práctica are graded on accuracy, but you can redo them as many times as you need — only your best score counts. Curiosidades are graded on completion only.',
      },
      {
        name: 'Práctica',
        weight: 10,
        desc: 'Assignments from VHL.',
      },
    ],
  },
  s4: {
    label: 'Spanish 4 / IB (S4)',
    categories: [
      {
        name: 'Evaluaciones',
        weight: 25,
        desc: 'Quizzes and tests — for us, mostly quizzes.',
      },
      {
        name: 'Dominio',
        weight: 25,
        desc: 'The completion percentage of your Learning Paths — this is the only thing that goes into this category.',
      },
      {
        name: 'Práctica',
        weight: 20,
        desc: 'Assignments from Reporteros Cuatro, via the KWL hub.',
      },
      {
        name: 'Español Práctico',
        weight: 20,
        desc: 'IB reading texts, and speaking practice like IA prep.',
      },
      {
        name: 'Trabajo de Clase',
        weight: 10,
        desc: 'Classwork — the warm-ups (calentamientos) and other practice activities on this website, including Curiosidades.',
      },
    ],
  },
};

// What the Evaluaciones board can say. Keep the words and colors matching
// pathStatus.js, examFlights.js and boardStyles.js.
const BOARD_PROGRESS = [
  ['check_in', 'Check-in abierto', "You haven't started this quiz's Ruta yet. Now is a good time."],
  ['on_time', 'A tiempo', "You're on pace. It tells you how many steps are left before the next goal."],
  ['early', 'Adelantado', "You're ahead of the class."],
  ['delayed', 'Con demora', "You're behind on your Ruta. It tells you how many steps it takes to catch up."],
  ['ready', 'Listo para embarcar', "You've reached every Ruta goal for this quiz. Review whenever you want."],
];
const BOARD_TODAY = [
  ['today', 'Hoy', "The quiz is today. If it's on the site, it hasn't opened yet."],
  ['boarding', 'Embarcando', 'The quiz is open. Start it now.'],
  ['closed', 'Puerta cerrada', 'The time to start has passed. Talk to me.'],
  ['flying', 'En vuelo', "You've started the quiz and haven't turned it in."],
  ['landed', 'Aterrizado', "You're done."],
];

const BoardWords = ({ title, rows }) => (
  <div className="space-y-3">
    <h3 className="text-lg font-black text-slate-800">{title}</h3>
    <dl className="m-0 grid gap-x-4 gap-y-1 sm:grid-cols-[13rem_1fr] sm:items-center sm:gap-y-2.5">
      {rows.map(([key, word, meaning]) => (
        <React.Fragment key={key}>
          <dt className={`w-fit rounded-md bg-[#14171d] px-2.5 py-1.5 font-mono text-sm font-bold uppercase ${STATUS_COLOR[key]}`}>{word}</dt>
          <dd className="m-0 mb-2 text-slate-600 leading-relaxed sm:mb-0">{meaning}</dd>
        </React.Fragment>
      ))}
    </dl>
  </div>
);

const SiteSection = ({ title, children }) => (
  <div className="space-y-2">
    <h3 className="text-lg font-black text-slate-800">{title}</h3>
    <div className="text-slate-600 leading-relaxed space-y-2">{children}</div>
  </div>
);

const GradingTable = ({ data }) => (
  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
    <h3 className="text-xl font-black text-slate-800">{data.label}</h3>
    <div className="space-y-3">
      {[...data.categories].sort((a, b) => b.weight - a.weight).map((cat) => (
        <div key={cat.name} className="flex gap-4 items-start border-t border-slate-100 pt-3 first:border-t-0 first:pt-0">
          <div className="shrink-0 w-16 text-right">
            <span className="text-2xl font-black text-indigo-600">{cat.weight}%</span>
          </div>
          <div>
            <p className="font-bold text-slate-800">{cat.name}</p>
            <p className="text-sm text-slate-500">{cat.desc}</p>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const FaqPage = () => {
  const { userData } = useAuth();
  // Each student only ever sees their own course's grading breakdown — the
  // two use different categories (and S2's "Práctica" and S4's "Práctica"
  // aren't even the same source), so showing both every time was just
  // asking a student to find themselves in the wrong half of the page.
  // Falls back to showing both only if a course somehow isn't set, rather
  // than silently showing nobody's.
  const course = userData?.course;
  const gradingToShow = course === 's2' ? [GRADING.s2] : course === 's4' ? [GRADING.s4] : [GRADING.s2, GRADING.s4];

  // Teacher-added entries (see admin/managers/FaqEditorManager.jsx) — kept
  // separate from the hand-curated content above so that content (sourced
  // word-for-word from the teacher's own dictated policy) never gets
  // reshuffled by an ad hoc admin form. These are purely additive, sorted
  // by `order`, and filtered to the student's own course same as grading.
  const [extraEntries, setExtraEntries] = useState([]);
  useEffect(() => {
    getCachedCollection('faq_entries')
      .then((entries) => {
        const visible = entries
          .filter((e) => !e.course || e.course === 'all' || e.course === course)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setExtraEntries(visible);
      })
      .catch((err) => console.error('Error loading FAQ entries:', err));
  }, [course]);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-10">
        <div>
          <Link to="/" className="text-slate-400 hover:text-slate-600 text-sm font-bold">← Volver</Link>
          <h1 className="text-4xl font-black text-slate-900 mt-2">Preguntas Frecuentes <span className="text-slate-400 text-xl font-bold">(FAQ)</span></h1>
          <p className="text-slate-500 mt-2">Answers to the questions I get asked most. This page is in English on purpose — it's meant to save both of us some time.</p>
        </div>

        {/* RECUPERACIONES */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <h2 className="text-2xl font-black text-slate-900">"I didn't do so great on my quiz — can I redo it?"</h2>
          <p className="text-slate-600 leading-relaxed">
            Yes. Go to your <strong>Evaluaciones</strong> card and click the <strong>Recuperaciones</strong> button.
            Select the quiz you want to retake and complete the reflection — it can be in English or Spanish.
            After that, you'll be given practice material; passing it with <strong>90% accuracy</strong> within the
            allotted time qualifies you to reassess.
          </p>
        </div>

        {/* EVALUACIONES BOARD */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 text-left">
          <div>
            <h2 className="text-2xl font-black text-slate-900">What do the words on the Evaluaciones board mean?</h2>
            <p className="text-slate-600 mt-2 leading-relaxed">
              The board works like the departures board at an airport: each quiz is a flight. Your classmates can't see your status,
              and it isn't a grade.
            </p>
          </div>
          <BoardWords title="Before the quiz: how your Ruta de Aprendizaje is going" rows={BOARD_PROGRESS} />
          <p className="text-slate-600 leading-relaxed">If a quiz has no status, it has no Ruta goals.</p>
          <BoardWords title="The day of the quiz" rows={BOARD_TODAY} />
          <p className="text-slate-600 leading-relaxed">
            <strong>What kind of quiz is it?</strong> Quizzes are written unless there's a tag next to the name.{' '}
            <strong>Oral</strong> means we do it out loud in class, and <strong>Emparejar</strong> means you match words
            instead of typing them. If the class doesn't pass an oral quiz, a written one follows, tagged{' '}
            <strong>Escrito</strong>.
          </p>
        </div>

        {/* QUIZ DAY */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 text-left text-slate-600 leading-relaxed">
          <h2 className="text-2xl font-black text-slate-900">What happens on quiz day?</h2>
          <ol className="m-0 list-decimal space-y-2 pl-6 marker:font-black marker:text-slate-900">
            <li>Your boarding pass (<strong>tarjeta de embarque</strong>) shows up on the Evaluaciones card, with a countdown to the start.</li>
            <li>When the quiz opens, click <strong>Comenzar examen</strong>. You only have a few minutes to start, and the card shows how long is left.</li>
            <li>The next page tells you how many questions there are and how much time you get. The clock starts when you click start, and you can't pause it.</li>
            <li>On a typed quiz, you see one question at a time. You can go back, and there are buttons for accents and ñ.</li>
            <li>Before you turn it in, you're asked if you're sure. After that, you can't change anything. If time runs out, it's sent with what you have.</li>
            <li>You see your score and the correct answers right away.</li>
          </ol>
          <p><strong>Stay on the quiz.</strong> The first time you switch tabs or click into another window, you get a warning. The second time, your quiz ends and is sent with what you've answered so far.</p>
          <p><strong>If it's an oral quiz</strong>, there's nothing to open on the site. We do it together in class, and your score shows up on the board if the class passes.</p>
          <p><strong>If you were absent</strong>, a message appears when you're back on the site. Use it to let me know you're ready, and I'll open the quiz for you.</p>
        </div>

        {/* POSTCARDS */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 text-left text-slate-600 leading-relaxed">
          <h2 className="text-2xl font-black text-slate-900">How do the postcards (postales) work?</h2>
          <p>
            Every class day brings a new postcard, the <strong>Destacado del Día</strong>. Weekends and vacations often bring an
            extra one.
          </p>
          <ol className="m-0 list-decimal space-y-2 pl-6 marker:font-black marker:text-slate-900">
            <li>Click <strong>Voltear la postal</strong> to turn it over and read the back, in Spanish and English. You'll also find a word of the day.</li>
            <li>The first time you turn one over, it gets stamped and joins your collection.</li>
            <li>Its country gets colored in on your map. Try to fill them all.</li>
          </ol>
          <p>
            <strong>Missed one?</strong> They're all saved in{' '}
            <Link to="/postales" className="font-bold text-indigo-600 underline hover:text-indigo-800">Mis postales</Link>, and you can read
            them whenever you want. Postcards don't count for your grade.
          </p>
          <h3 className="text-lg font-black text-slate-800">What is El reto del cartero?</h3>
          <p>
            It's a game about the month's postcards, with {LETTERS} questions and {SECONDS.pais} to {SECONDS.dato} seconds for each one.{' '}
            <strong>Every question comes straight from the postcards</strong>: what the text says, which country it's from, or what the
            word of the day means. If you've read them, you're ready. The top of Mis postales tells you when the next one opens.
          </p>
          <p>You can win passes and time boosts to use in your Rutas and when you practice for a retake:</p>
          <ul className="m-0 list-disc space-y-1 pl-6">
            {[...PRIZES].reverse().map(({ from, passes, boosts }, i, all) => (
              <li key={from}>
                <strong>{from === LETTERS ? `All ${LETTERS} right` : `${from} or ${all[i + 1].from - 1} right`}:</strong>{' '}
                {passes > 0 && `${passes} passes and `}{boosts} time boosts
              </li>
            ))}
          </ul>
          <p>
            Only your first try can win a prize, so read your postcards first. After that, you can play again for practice, and play
            earlier months too. It isn't part of your grade.
          </p>
        </div>

        {/* GRADING */}
        <div className="space-y-4">
          <div>
            <h2 className="text-2xl font-black text-slate-900">How is my grade calculated?</h2>
          </div>
          {gradingToShow.map((data) => <GradingTable key={data.label} data={data} />)}
        </div>

        {/* SITE TOUR */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
          <div>
            <h2 className="text-2xl font-black text-slate-900">How do I use this website?</h2>
            <p className="text-slate-600 mt-2 leading-relaxed">
              Think of the main panel as your <strong>digital lesson plan for the day</strong> — it's laid out in the
              same order we actually do things in class. The side panel is for resources, required work, and games.
            </p>
          </div>

          <SiteSection title="Main panel, top to bottom">
            <p><strong>Evaluaciones</strong> — shows today's quiz (if there is one) and the next two coming up. The <strong>Calendario</strong> button shows long-term assessments, and <strong>Recuperaciones</strong> is where you go to make up a quiz (see above).</p>
            <p><strong>Calentamiento</strong> — your daily warm-up: verb practice on whatever we're covering most recently, plus a vocab review pulling from everything since the beginning of Spanish 1 — not just this course. The <strong>Promedio</strong> score here feeds into your Trabajo de Clase grade — it's based on accuracy, but you can redo any part of it until you're happy with your score.</p>
            <p><strong>Curiosidad</strong> — a daily cultural fact or bit of trivia about a Spanish-speaking place, person, or custom. Graded on completion only.</p>
            <p><strong>Gramática</strong> — what we're covering that day, split into new material and review, with links to the specific grammar notes plus broader topic pages if you want to look something up that isn't on today's agenda.</p>
            <p><strong>Vocabulario</strong> — the vocab set we're currently working with. The <strong>Índice</strong> button lets you browse other chapters, including past years' notes.</p>
            <p>Some days you'll also see other cards — música, reading, writing, listening, or a cultural activity — these aren't daily, but when they show up they're usually interactive.</p>
            <p>The <strong>Destacado del Día</strong> is a postcard about a person, place, or tradition from the Spanish-speaking world. It's just for fun and isn't part of your grade (see "How do the postcards work?" above).</p>
          </SiteSection>

          <SiteSection title="Side panel">
            <p><strong>El Recreo</strong> — the "activity room." Nothing here is ever required for class; it's just for fun and extra practice. Games include Señordle (a daily Spanish word puzzle), Atando Cabos (a Connections-style category game), Eslabones (a word-chain game), ¡Zas! and Ráfaga (live multiplayer games you join with a room code), El Impostor (another room-code multiplayer game), Silabaso (build words from a shared pool of syllables using the clues given), and Tico Talk (a curated video section). New games get added from time to time, so it's worth checking back.</p>
            <p><strong>Tareas</strong> — your homework: what's assigned and when it's due.</p>
            <p><strong>Ruta de Aprendizaje</strong> — your assigned learning paths (think of it as a Duolingo made for exactly what we're covering). These appear below Tareas with their own due dates. After the due date, a path moves to the archive, where you can still complete it for a grade penalty — the longer you wait, the bigger the penalty. You can also revisit any path at any time just for extra practice; that earns ranking points but has no effect on your grade either way.</p>
            <p><strong>Leaderboard / ranking</strong> — tracks points from everything you do (practice, homework, games, warm-ups) and shows all-time, monthly, and weekly top scores, plus the longest active streaks. You also earn badges as you go. These points are mostly just for fun and motivation.</p>
            <p><strong>Panel de Recursos</strong> — an expandable panel with general help resources and information on upcoming trips, plus other practice or reference links.</p>
            <p><strong>Practice Hub</strong> — optional, à la carte practice by specific skill or vocab set. You can filter it "por evaluación" to see practice tied to your next quiz, or just browse everything else. Nothing here is assigned, but you do earn points for it.</p>
          </SiteSection>
        </div>

        {/* TEACHER-ADDED ENTRIES */}
        {extraEntries.length > 0 && (
          <div className="space-y-4">
            {extraEntries.map((entry) => (
              <div key={entry.id} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                <h2 className="text-2xl font-black text-slate-900">{entry.question}</h2>
                <p className="text-slate-600 leading-relaxed">{renderFormattedText(entry.answer)}</p>
              </div>
            ))}
          </div>
        )}

        {/* Required attribution for third-party open-source art used in
            Mi Avatar's accessory stickers (CC BY / CC BY-SA licenses) */}
        <p className="text-center text-[11px] text-slate-400 pt-4">
          Algunos stickers de avatar usan iconos de{' '}
          <a href="https://game-icons.net/" target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-600">
            game-icons.net
          </a>{' '}
          (Lorc, Delapouite — CC BY 3.0) y{' '}
          <a href="https://openmoji.org/" target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-600">
            OpenMoji
          </a>{' '}
          (CC BY-SA 4.0).
        </p>
      </div>
    </div>
  );
};

export default FaqPage;
