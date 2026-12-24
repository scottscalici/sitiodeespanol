const LONGEST = 34;

// The line of type a practice sets: the sentence with its answer in place
// ("Elena es simpática."), or just the answer when that doesn't work out.
const lineText = (block) => {
  if (block.type === 'drill') {
    const row = block.rows[block.rows.length - 1];
    return [...(row.context || []).slice(-1), row.answer].join(' ');
  }
  const { prompt = '', answer } = block.question;
  const word = typeof answer === 'string' ? answer.split('|')[0].trim() : '';
  if (!word) return 'Práctica';
  if (prompt.split(/_{2,}/).length !== 2) return word;
  const sentence = prompt
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/^.*?:\s+(?=.*_{2,})/, '')
    .replace(/_{2,}/, word)
    .replace(/\s+/g, ' ')
    .trim();
  return sentence.length <= LONGEST ? sentence.charAt(0).toUpperCase() + sentence.slice(1) : word;
};

// A note's practice, in order: [{ index (of its block), text }].
export const practiceOf = (note) =>
  (Array.isArray(note?.blocks) ? note.blocks : [])
    .map((block, index) => ({ block, index }))
    .filter(({ block }) => (block.type === 'question' && block.question) || (block.type === 'drill' && block.rows?.length))
    .map(({ block, index }) => ({ index, text: lineText(block) }));

// How far a student is with a note, from what is saved in progress.imprenta[id].
export const progressOf = (note, saved) => {
  const lines = practiceOf(note);
  const printed = Boolean(saved?.impresa);
  return { total: lines.length, count: printed ? lines.length : lines.filter((l) => saved?.lineas?.includes(l.index)).length, printed };
};
