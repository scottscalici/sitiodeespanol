// What the announcer says, with the English under it. One is picked at random.
const LINES = {
  start: [['¡Los Coquíes patean primero!', 'The Coquíes shoot first!']],
  ours: [
    ['El Coquí pone la pelota en el punto.', 'The Coquí puts the ball on the spot.'],
    ['El portero espera. ¿Adónde va a ir?', 'The goalkeeper waits. Where will it go?'],
    ['Hay silencio en el estadio…', 'The stadium goes quiet…'],
  ],
  mustScore: [['¡Hay que meter este gol!', 'This one has to go in!']],
  theirs: [
    ['Ahora patea el otro equipo. ¡Prepárate, portero!', 'Now the other team shoots. Get ready, goalkeeper!'],
    ['El Coquí se pone los guantes.', 'The Coquí puts the gloves on.'],
  ],
  mustSave: [['¡Hay que atajar este penal!', 'This one has to be saved!']],
  goal: [
    ['¡Gooool! ¡Qué penal!', 'Goooal! What a penalty!'],
    ['¡Gol! El portero no pudo hacer nada.', 'Goal! There was nothing the goalkeeper could do.'],
    ['¡A la red! Los Coquíes celebran.', 'Into the net! The Coquíes celebrate.'],
  ],
  topCorner: [['¡Golazo! ¡En el ángulo!', 'What a goal! Right in the top corner!']],
  saved: [['¡Atajó el portero!', 'The goalkeeper saved it!'], ['El portero adivinó el lado.', 'The goalkeeper guessed the side.']],
  weak: [['Muy flojo: directo al portero.', 'Too weak: straight to the goalkeeper.']],
  post: [['¡Pega en el palo! Casi, casi…', 'It hits the post! So close…']],
  over: [['¡Muy fuerte! La pelota se va por arriba.', 'Too strong! The ball goes over.']],
  wide: [['¡Muy fuerte! La pelota se va afuera.', 'Too strong! The ball goes wide.']],
  theySaved: [['¡Atajadón! ¡Qué portero tienen los Coquíes!', 'What a save! What a goalkeeper the Coquíes have!'], ['¡La atajó! ¡Increíble!', 'Saved! Incredible!']],
  tipped: [['¡La toca con los dedos y la saca!', 'Fingertips! It is pushed away!']],
  theirGoal: [['Gol del otro equipo.', 'A goal for the other team.'], ['La pelota entra. ¡Ánimo, Coquíes!', 'The ball goes in. Come on, Coquíes!']],
  early: [['¡Saltó muy pronto! El jugador cambió de lado.', 'Too early! The shooter changed sides.']],
  theirMiss: [['¡La mandó a las nubes! No es gol.', 'It went into the clouds! No goal.']],
  sudden: [['¡Empate! Ahora, un penal cada uno hasta que alguien gane.', 'A tie! Now one kick each until somebody wins.']],
  won: [['¡Ganaron los Coquíes!', 'The Coquíes win!']],
  lost: [['Esta vez gana el otro equipo. ¡Pide la revancha!', 'The other team wins this time. Ask for a rematch!']],
};

const one = (list, random) => list[Math.floor(random() * list.length)];

export const say = (key, random = Math.random) => {
  const [es, en] = one(LINES[key], random);
  return { es, en };
};

const ROWS = { 1: 'arriba', 0: 'a media altura', '-1': 'abajo' };
const COLS = { '-1': 'a la izquierda', 0: 'al centro', 1: 'a la derecha' };
export const placeName = ([col, row]) => `${ROWS[row]}, ${COLS[col]}`;

// What gives the kick away. With `twist` it also names a place it won't go.
export const clueFor = ([col, row], twist, random = Math.random) => {
  const place = placeName([col, row]);
  if (random() >= twist) return one([`Va a patear ${place}.`, `¡Salta ${place}!`, `La pelota va ${place}.`], random);
  const other = one([-1, 0, 1].filter((c) => c !== col), random);
  return one([`No va ${COLS[other]}. ¡Va ${place}!`, `Mira ${COLS[other]}, pero va a patear ${place}.`, `Va ${place}, no ${COLS[other]}.`], random);
};
