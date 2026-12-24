const LEVELS = ['1', '2', '3'];

// What the bill calls a prompt: the topic it opens with ("Las redes sociales:
// ¿qué…"), or its first words.
export const topicOf = (text = '') => {
  const topic = text.match(/^([^:¿?]{3,48}):\s(?=[¿¡(A-ZÁÉÍÓÚÑ])/)?.[1];
  if (topic) return topic.trim();
  const words = text.trim().split(/\s+/);
  return words.length <= 7 ? text.trim() : `${words.slice(0, 6).join(' ').replace(/[,;.]$/, '')}…`;
};

// Every prompt of a conversation that can be practiced, as { key, text }. A
// timed one with no questions counts its presentation.
export const promptsOf = (raw = {}) => {
  const list = [
    ...LEVELS.flatMap((level) => (raw.preguntas?.[level] || []).map((text, i) => ({ key: `n${level}-${i}`, level, text }))),
    ...(raw.preguntas_apoyo || []).map((qa, i) => ({ key: `a-${i}`, text: qa.pregunta })),
  ];
  const timed = Number(raw.prep_seconds) > 0 || Boolean(raw.presentation_segments);
  return list.length || !timed ? list : [{ key: 'presentacion', text: 'Tu presentación' }];
};
