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
  strike: [['¡Strike! Se le fue ese lanzamiento.', 'Strike! That pitch got away.']],
  out: [
    ['¡Ponchado! El bateador está fuera.', 'Struck out! The batter is out.'],
    ['¡Fuera! Buen lanzamiento de las Ballenas.', 'Out! Good pitch by the Ballenas.'],
  ],
  1: [['¡Sencillo! La pelota pasa por el campo corto.', 'A single! The ball gets past the shortstop.'], ['¡Imparable! Llega a primera base.', 'A hit! Safe at first base.']],
  2: [['¡Doble! La pelota cae entre los jardineros.', 'A double! The ball drops between the outfielders.']],
  3: [['¡Triple! La pelota pega en la pared.', 'A triple! The ball hits the wall.']],
  4: [['¡Se va, se va, se fue! ¡Jonrón al agua!', 'Going, going, gone! A home run into the water!']],
  scored: [['¡Carrera! Los Coquíes celebran.', 'A run! The Coquíes celebrate.']],
  change: [['Cambio de lado. Ahora batean las Ballenas.', 'Changing sides. The Ballenas are up to bat.']],
  field: [['¡La pelota viene hacia ti! ¡Atrápala!', 'The ball is coming to you! Catch it!']],
  caught: [['¡Qué atrapada! No entra ninguna carrera.', 'What a catch! No runs score.']],
  dropped: [['¡Se cayó la pelota! Anotan las Ballenas.', 'The ball dropped! The Ballenas score.']],
  extra: [['¡Empate! Vamos a una entrada extra.', 'A tie! We go to an extra inning.']],
  won: [['¡Ganaron los Coquíes! ¡Qué partido!', 'The Coquíes win! What a game!']],
  lost: [['Ganan las Ballenas. ¡Mañana hay otro partido!', 'The Ballenas win. There is another game tomorrow!']],
  tied: [['Empezó a llover: el partido termina en empate.', 'It started to rain: the game ends in a tie.']],
};
export const say = (key, random = Math.random) => {
  const [es, en] = LINES[key][Math.floor(random() * LINES[key].length)];
  return { es, en };
};
