import { useState } from 'react';
import { fetchClassSchedule, fetchScheduleOverrideForDate, isQuizStartWindowOpen, mergeScheduleBlocks } from '../../utils/classSchedule';
import { classMeetings, lastUnusableDate, recordClassPassed, scheduleWrittenQuiz, sectionKey, undoClassResult, writtenMeeting } from '../../utils/classQuizzes';
import { shortDate } from '../../utils/examFlights';

const ASK_FOR_DAYS = 30;
const SHOW_ANSWER_DAYS = 7;
const daysBetween = (from, to) => (new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86400000;
const button = 'rounded-lg px-3.5 py-2 text-sm font-black transition-colors disabled:opacity-50';

// Each oral quiz that has met, one entry per class: waiting for an answer, or
// answered recently enough to undo.
const oralQuizzes = (flights, sections, calendar, today) =>
  sections.flatMap((section) =>
    flights
      .filter((f) => f.oral && f.circle)
      .flatMap((flight) => {
        const heldOn = classMeetings(calendar, section).filter((c) => Number(c.dia) === flight.dia && c.fecha <= today).at(-1)?.fecha;
        const record = flight.results.find((r) => sectionKey(r.section) === sectionKey(section)) || null;
        if (!heldOn) return [];
        const written = writtenMeeting(record, calendar)?.fecha || null;
        const show = record
          ? daysBetween(new Date(record.decidedAt).toLocaleDateString('en-CA'), today) <= SHOW_ANSWER_DAYS || written >= today
          : daysBetween(heldOn, today) <= ASK_FOR_DAYS;
        return show ? [{ key: `${flight.circle.id}-${section}`, section, heldOn, record, written, flight }] : [];
      })
  );

// The teacher's answer for each oral quiz, one per class.
export default function OralResults({ flights, sections, calendar, today, onChange }) {
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null); // { key, text }
  const quizzes = oralQuizzes(flights, sections, calendar, today);
  if (!quizzes.length) return null;

  const run = async (quiz, action) => {
    setBusy(quiz.key);
    setMessage(null);
    try {
      const text = await action();
      await onChange();
      if (text) setMessage({ key: quiz.key, text });
    } catch (err) {
      console.error('Error saving the oral quiz result:', err);
      setMessage({ key: quiz.key, text: `Nothing was saved. ${/^No (words|students)/.test(err.message) ? err.message : 'Please try again.'}` });
    }
    setBusy(null);
  };
  const asQuiz = ({ flight, section, heldOn }) => ({ circle: flight.circle, section, heldOn });
  const passed = (quiz) => run(quiz, async () => void (await recordClassPassed(asQuiz(quiz))));
  const notPassed = (quiz) =>
    run(quiz, async () => {
      const now = new Date();
      const [regular, exceptions] = await Promise.all([fetchClassSchedule(), fetchScheduleOverrideForDate(today)]);
      const startWindow = isQuizStartWindowOpen(quiz.section, mergeScheduleBlocks(regular, exceptions), sectionKey(quiz.section).slice(-1), now);
      const after = lastUnusableDate({ heldOn: quiz.heldOn, section: quiz.section, calendar, startWindow, now });
      const record = await scheduleWrittenQuiz(asQuiz(quiz), { config: quiz.flight.config, after });
      return writtenMeeting(record, calendar) ? null : 'There are no more class days on the calendar for this quiz.';
    });
  const undo = (quiz) =>
    run(quiz, async () => {
      const started = await undoClassResult(quiz.record);
      return started ? `Not undone: ${started} ${started === 1 ? 'student has' : 'students have'} already started the written quiz.` : null;
    });

  return (
    <ul aria-label="Oral quizzes" className="relative list-none m-0 mb-4 p-0 rounded-xl bg-white text-slate-900 divide-y divide-slate-200">
      {quizzes.map((quiz) => {
        const { key, section, heldOn, record, written, flight } = quiz;
        return (
          <li key={key} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3">
            <div className="flex-1 min-w-48">
              <p className="font-black">
                {flight.label} <span className="font-bold text-slate-600">· {section} · {shortDate(heldOn)}</span>
              </p>
              <p className="text-sm font-bold text-slate-700">
                {!record
                  ? 'Oral quiz: how did the class do?'
                  : record.result === 'passed'
                    ? `Class passed: 100% saved for ${record.graded} ${record.graded === 1 ? 'student' : 'students'}.`
                    : `Class didn't pass: written quiz ${written ? `on ${shortDate(written)}` : 'has no class day left'}.`}
              </p>
              {message?.key === key && <p role="status" className="text-sm font-bold text-rose-800">{message.text}</p>}
            </div>
            {record ? (
              <button type="button" disabled={busy === key} onClick={() => undo(quiz)} className={`${button} bg-slate-200 hover:bg-slate-300 text-slate-900`}>
                {busy === key ? 'Undoing…' : 'Undo'}
              </button>
            ) : busy === key ? (
              <span className="text-sm font-black text-slate-700">Saving…</span>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => passed(quiz)} className={`${button} bg-emerald-700 hover:bg-emerald-600 text-white`}>Class passed</button>
                <button type="button" onClick={() => notPassed(quiz)} className={`${button} bg-slate-800 hover:bg-slate-700 text-white`}>Class didn't pass</button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
