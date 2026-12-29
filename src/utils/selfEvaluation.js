import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedQuery, invalidateCollectionCache } from './firestoreCache';

// The speaking rubric a student fills in about themselves after a conversation. Any answer is a 100: the point is honesty, so
// nothing here may ever turn the letters into a score. Answers are private to the
// student and the teacher, saved in conversacion_notes apart from the notes.
export const LEVELS = [
  { id: 'A', name: 'Beginning' },
  { id: 'B', name: 'Developing' },
  { id: 'C', name: 'Meeting Expectations' },
  { id: 'D', name: 'Exceeding Expectations' },
];
export const CRITERIA = [
  {
    id: 'confianza',
    name: 'Confianza',
    A: 'I feel nervous and hesitate a lot when speaking Spanish.',
    B: 'I sometimes feel nervous, but I try to speak more often.',
    C: 'I feel more comfortable speaking and can express myself without much hesitation.',
    D: 'I speak Spanish confidently and enjoy expressing myself.',
  },
  {
    id: 'vocabulario',
    name: 'Vocabulario',
    A: 'I mostly use the same words and find it hard to try new or previously studied ones.',
    B: 'I sometimes use new and previously studied words, but I still rely on familiar ones.',
    C: 'I often try to use both new and previously studied words to expand my vocabulary.',
    D: 'I regularly use a variety of new and previously studied words and enjoy learning them.',
  },
  {
    id: 'fluidez',
    name: 'Fluidez',
    A: 'I often pause and struggle to find words when speaking.',
    B: "I sometimes pause, but I'm starting to speak more smoothly with simple sentences.",
    C: 'I speak more smoothly with simple sentences and can keep a basic conversation going.',
    D: 'I speak smoothly with simple and some complex sentences, and can keep up with basic conversations confidently.',
  },
  {
    id: 'comprension',
    name: 'Comprensión',
    A: 'I often need help understanding and responding to questions.',
    B: 'I sometimes understand questions and try to respond, even if I need help.',
    C: 'I usually understand questions and can respond with some help.',
    D: 'I understand most questions and can respond confidently, even if I make mistakes.',
  },
  {
    id: 'pronunciacion',
    name: 'Pronunciación',
    A: 'I often mispronounce words and English interference makes it hard to be understood.',
    B: "I sometimes mispronounce words, and English interference is noticeable, but I'm improving and can be understood with some effort.",
    C: 'I usually pronounce words clearly, with minimal English interference, and can be understood by others.',
    D: 'I pronounce words clearly and confidently, with little to no English interference, making it easy for others to understand me.',
  },
];
export const SELF_EVALUATION_GRADE = 100;

// Every conversation from this día on (January 2027) has the rubric by itself, in both
// classes. The box in Conversación Manager saves `rubrica` true or false and always wins.
const EVERY_ONE_FROM_DIA = 36;
const diasOf = (conversation) => [conversation?.dias ?? []].flat().map(Number);
const newDias = (conversation) => diasOf(conversation).filter((d) => d >= EVERY_ONE_FROM_DIA);
// A conversation that opens somewhere else on the site has no page to put it on.
export const hasSelfEvaluation = (conversation) => Boolean(!conversation?.externalLink && (conversation?.rubrica ?? newDias(conversation).length > 0));
// The días its grade belongs to: an older conversation used again counts on its new day.
export const gradedDias = (conversation) => (newDias(conversation).length ? newDias(conversation) : diasOf(conversation));
export const isComplete = (answers) => CRITERIA.every((c) => answers?.[c.id]);

const KIND = 'rubrica';
const docFor = (uid, activityId) => doc(db, 'conversacion_notes', `${uid}_${activityId}__${KIND}`);

export const fetchSelfEvaluation = async (uid, activityId) => {
  const snap = await getDoc(docFor(uid, activityId));
  return snap.exists() ? snap.data() : null;
};
export const saveSelfEvaluation = async (uid, activityId, answers, previous) => {
  const now = new Date().toISOString();
  const record = { uid, activityId, kind: KIND, respuestas: answers, submittedAt: previous?.submittedAt || now, updatedAt: now };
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
