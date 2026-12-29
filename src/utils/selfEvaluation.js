import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { RUBRICS } from '../data/speakingRubrics';
import { getCachedQuery, invalidateCollectionCache } from './firestoreCache';

// The speaking rubric a student fills in about themselves after a conversation. Any answer is a 100: the point is honesty, so
// nothing here may ever turn the letters into a score. Answers are private to the
// student and the teacher, saved in conversacion_notes apart from the notes.
export const SELF_EVALUATION_GRADE = 100;

// Every conversation from this día on (January 2027) has the rubric by itself, in both
// classes. The box in Conversación Manager saves `rubrica` true or false and always wins.
const EVERY_ONE_FROM_DIA = 36;
const diasOf = (conversation) => [conversation?.dias ?? []].flat().map(Number);
const newDias = (conversation) => diasOf(conversation).filter((d) => d >= EVERY_ONE_FROM_DIA);
// A conversation that opens somewhere else on the site has no page to put it on, except the
// IB photos, whose page shows it.
export const canHaveRubric = (conversation) => !conversation?.externalLink || Boolean(conversation.oral);
export const hasSelfEvaluation = (conversation) => Boolean(canHaveRubric(conversation) && (conversation?.rubrica ?? newDias(conversation).length > 0));
// The días its grade belongs to: an older conversation used again counts on its new day.
export const gradedDias = (conversation) => (newDias(conversation).length ? newDias(conversation) : diasOf(conversation));
// Spanish 4 uses the IB's, one for HL and one for SL (users.ibLevel, set in Roster). Tabú
// has no presentation or photo, so it keeps the general one.
export const usesIbRubric = (conversation, course) => course === 's4' && !conversation?.tabu;
export const rubricOf = (record) => RUBRICS[record?.rubrica] || RUBRICS.general;
export const isComplete = (rubric, answers) => rubric.criteria.every((c) => answers?.[c.id]);

const KIND = 'rubrica';
const docFor = (uid, activityId) => doc(db, 'conversacion_notes', `${uid}_${activityId}__${KIND}`);

export const fetchSelfEvaluation = async (uid, activityId) => {
  const snap = await getDoc(docFor(uid, activityId));
  return snap.exists() ? snap.data() : null;
};
export const saveSelfEvaluation = async (uid, activityId, { rubrica, answers, previous }) => {
  const now = new Date().toISOString();
  const record = { uid, activityId, kind: KIND, rubrica, respuestas: answers, submittedAt: previous?.submittedAt || now, updatedAt: now };
  await setDoc(docFor(uid, activityId), record);
  invalidateCollectionCache(`self_evaluations_${uid}`);
  return record;
};

// The conversations one student has done theirs for, as a Set of ids.
export const fetchMySelfEvaluations = async (uid) => {
  const mine = await getCachedQuery(`self_evaluations_${uid}`, () => getDocs(query(collection(db, 'conversacion_notes'), where('uid', '==', uid), where('kind', '==', KIND))));
  return new Set(mine.map((n) => n.activityId));
};
// Everyone's, for the gradebook: { "<uid>__<activityId>": record }.
export const fetchAllSelfEvaluations = async () => {
  const snap = await getDocs(query(collection(db, 'conversacion_notes'), where('kind', '==', KIND)));
  return Object.fromEntries(snap.docs.map((d) => [`${d.data().uid}__${d.data().activityId}`, d.data()]));
};
