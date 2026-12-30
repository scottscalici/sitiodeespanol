// How the class grade is made, per course: the one list used by the FAQ, "Mi nota" and
// the Gradebook. `key` ties a category to its grades in utils/notas.js.
export const GRADING = {
  s2: {
    label: 'Spanish 2 (S2)',
    categories: [
      {
        key: 'evaluaciones',
        name: 'Evaluaciones',
        weight: 35,
        desc: 'Quizzes and tests. Both are recorded in the gradebook the same way, but tests are weighted more heavily than quizzes.',
      },
      {
        key: 'dominio',
        name: 'Dominio',
        weight: 25,
        desc: 'All of your assigned Learning Paths (Rutas de Aprendizaje). This grade is based only on completing the path — not on your score within each segment.',
      },
      {
        key: 'practico',
        name: 'Español Práctico',
        weight: 20,
        desc: 'Speaking, listening, reading, and writing activities.',
      },
      {
        key: 'clase',
        name: 'Trabajo de Clase',
        weight: 10,
        desc: 'Classwork — the warm-ups (calentamientos) and Curiosidades on this website. Verb conjugations in the warm-up are graded on accuracy, but you can redo them as many times as you need — only your best score counts. Curiosidades are graded on completion only.',
      },
      {
        key: 'practica',
        name: 'Práctica',
        weight: 10,
        desc: 'All the prácticas on this website: the ones we do in class and the ones for each lesson. You can redo them, and only your best score counts. Earlier lessons also have grades from VHL.',
      },
    ],
  },
  s4: {
    label: 'Spanish 4 / IB (S4)',
    categories: [
      {
        key: 'evaluaciones',
        name: 'Evaluaciones',
        weight: 25,
        desc: 'Quizzes and tests — for us, mostly quizzes.',
      },
      {
        key: 'dominio',
        name: 'Dominio',
        weight: 25,
        desc: 'The completion percentage of your Learning Paths — this is the only thing that goes into this category.',
      },
      {
        key: 'practica',
        name: 'Práctica',
        weight: 20,
        desc: 'All the prácticas on this website: the ones we do in class and the ones for each unit. You can redo them, and only your best score counts. Earlier units also have grades from the KWL hub.',
      },
      {
        key: 'practico',
        name: 'Español Práctico',
        weight: 20,
        desc: 'IB reading texts, and speaking practice like IA prep.',
      },
      {
        key: 'clase',
        name: 'Trabajo de Clase',
        weight: 10,
        desc: 'Classwork — the warm-ups (calentamientos) and Curiosidades on this website.',
      },
    ],
  },
};
