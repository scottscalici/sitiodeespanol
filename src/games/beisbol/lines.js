// What the announcer says, with the English under it. One is picked at random.
export const LINES = {
  start: [['¡Bienvenidos a Samaná! Los Coquíes batean primero.', 'Welcome to Samaná! The Coquíes bat first.']],
  batter: [
    ['El bateador se prepara en el plato.', 'The batter gets ready at the plate.'],
    ['El lanzador mira al bateador…', 'The pitcher looks at the batter…'],
    ['Aquí viene el próximo bateador.', 'Here comes the next batter.'],
  ],
  onBase: [
    ['¡Hay corredores en las bases!', 'There are runners on base!'],
    ['El corredor espera una oportunidad.', 'The runner is waiting for a chance.'],
  ],
  swing: [['¡Ahí viene la pelota!', 'Here comes the ball!']],
  slow: [['¡Una bola lenta! Buena oportunidad.', 'A slow ball! Good chance.']],
  fast: [['¡Cuidado! Viene una recta muy rápida.', 'Careful! A very fast one is coming.']],
  strike: [['¡Strike! Se le fue ese lanzamiento.', 'Strike! That pitch got away.']],
  struckOut: [
    ['¡Ponchado! El bateador está fuera.', 'Struck out! The batter is out.'],
    ['¡Fuera! Buen lanzamiento de las Ballenas.', 'Out! Good pitch by the Ballenas.'],
  ],
  1: [['¡Sencillo! La pelota pasa por el campo corto.', 'A single! The ball gets past the shortstop.'], ['¡Imparable! Llega a primera base.', 'A hit! Safe at first base.']],
  2: [['¡Doble! La pelota cae entre los jardineros.', 'A double! The ball drops between the outfielders.']],
  3: [['¡Triple! La pelota pega en la pared.', 'A triple! The ball hits the wall.']],
  4: [['¡Se va, se va, se fue! ¡Jonrón al agua!', 'Going, going, gone! A home run into the water!']],
  flying: [['¡Le pega a la pelota! Va volando…', 'Contact! The ball is flying…']],
  caught: [
    ['¡Qué mala suerte! Buen batazo, pero la atrapan.', 'What bad luck! A good hit, but they catch it.'],
    ['¡Elevado al jardín! La Ballena espera… ¡y la atrapa!', 'Fly ball to the outfield! The Ballena waits… and catches it!'],
  ],
  error: [['¡Error! A la Ballena se le cae la pelota. ¡Corre a primera!', 'Error! The Ballena drops the ball. Run to first!']],
  whiff: [['¡Strike! El bateador no le dio a la pelota.', 'Strike! The batter did not hit the ball.']],
  scored: [['¡Carrera! Los Coquíes celebran.', 'A run! The Coquíes celebrate.']],
  change: [['Cambio de lado. Ahora batean las Ballenas.', 'Changing sides. The Ballenas are up to bat.']],
  field: [['¡La pelota viene hacia ti! ¡Atrápala!', 'The ball is coming to you! Catch it!']],
  dropped: [['¡Se cayó la pelota! Anotan las Ballenas.', 'The ball dropped! The Ballenas score.']],
  extra: [['¡Empate! Vamos a una entrada extra.', 'A tie! We go to an extra inning.']],
  won: [['¡Ganaron los Coquíes! ¡Qué partido!', 'The Coquíes win! What a game!']],
  lost: [['Ganan las Ballenas. ¡Mañana hay otro partido!', 'The Ballenas win. There is another game tomorrow!']],
  tied: [['Empezó a llover: el partido termina en empate.', 'It started to rain: the game ends in a tie.']],
};

// Where to throw: 1 to 3 are bases, 4 is home. The first inning says it straight;
// after that, the student works it out from the runner. The English comes later,
// or nobody would need to listen.
const THROWS = {
  simple: [
    [1, '¡Tira a primera!', 'Throw to first!'], [2, '¡Tira a segunda!', 'Throw to second!'], [3, '¡Tira a tercera!', 'Throw to third!'], [4, '¡Tira al plato!', 'Throw to home plate!'],
    [1, '¡Lánzala a primera base!', 'Throw it to first base!'], [2, '¡Lánzala a segunda base!', 'Throw it to second base!'], [3, '¡Lánzala a tercera base!', 'Throw it to third base!'], [4, '¡Lánzala a casa!', 'Throw it home!'],
  ],
  thinking: [
    [1, '¡El bateador corre a la primera base!', 'The batter is running to first base!'],
    [2, '¡El corredor sale de primera y va a la próxima base!', 'The runner leaves first and goes to the next base!'],
    [3, '¡El corredor de segunda quiere llegar a tercera!', 'The runner on second wants to get to third!'],
    [4, '¡El corredor de tercera quiere anotar!', 'The runner on third wants to score!'],
    [2, '¡No tires a primera! ¡Tira a segunda!', "Don't throw to first! Throw to second!"],
    [3, '¡No la tires a casa! ¡Tírala a tercera!', "Don't throw it home! Throw it to third!"],
  ],
};
export const callThrow = (inning, random = Math.random) => {
  const list = inning === 1 ? THROWS.simple : THROWS.thinking;
  const [base, es, en] = list[Math.floor(random() * list.length)];
  return { base, es, en, thinking: inning > 1 };
};

export const say = (key, random = Math.random) => {
  const [es, en] = LINES[key][Math.floor(random() * LINES[key].length)];
  return { es, en };
};
