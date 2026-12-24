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
  rival: [
    ['La Ballena se prepara para batear.', 'The Ballena gets ready to bat.'],
    ['¡Vamos, Coquíes! Hay que sacarla.', "Let's go, Coquíes! Get this one out."],
  ],
  rivalOnBase: [
    ['¡Cuidado! Las Ballenas tienen corredores en las bases.', 'Careful! The Ballenas have runners on base.'],
    ['El corredor quiere anotar.', 'The runner wants to score.'],
  ],
  throwing: [['El Coquí lanza la pelota…', 'The Coquí throws the pitch…']],
  rivalStrike: [['¡Strike! La Ballena no le dio a la pelota.', 'Strike! The Ballena did not hit the ball.']],
  rivalStruckOut: [['¡Ponchada! La Ballena está fuera.', 'Struck out! The Ballena is out.']],
  fly: [['¡Elevado fácil! El Coquí la atrapa.', 'An easy fly ball! The Coquí catches it.']],
  // Where the throw got someone out.
  out1: [['¡Tira a primera y es out!', 'He throws to first, and it is an out!']],
  out2: [['¡Tira a segunda y es out!', 'He throws to second, and it is an out!']],
  out3: [['¡Tira a tercera y es out!', 'He throws to third, and it is an out!']],
  out4: [['¡Tira al plato y es out! ¡No entra la carrera!', 'He throws home, and it is an out! The run does not count!']],
  rivalHit: [['¡La Ballena le pega bien! La pelota pasa entre los jardineros.', 'The Ballena hits it well! It gets past the outfielders.']],
  badThrow: [['¡Tiro equivocado! La Ballena llega a primera.', 'Wrong throw! The Ballena gets to first.']],
  dropped: [['¡Se cayó la pelota! La Ballena llega a primera.', 'The ball dropped! The Ballena gets to first.']],
  rivalScored: [['Anotan las Ballenas.', 'The Ballenas score.']],
  most: [['Cinco carreras: termina la entrada.', 'Five runs: the inning is over.']],
  extra: [['¡Empate! Vamos a una entrada extra.', 'A tie! We go to an extra inning.']],
  won: [['¡Ganaron los Coquíes! ¡Qué partido!', 'The Coquíes win! What a game!']],
  lost: [['Ganan las Ballenas. ¡Mañana hay otro partido!', 'The Ballenas win. There is another game tomorrow!']],
  tied: [['Empezó a llover: el partido termina en empate.', 'It started to rain: the game ends in a tie.']],
};

export const say = (key, random = Math.random) => {
  const [es, en] = LINES[key][Math.floor(random() * LINES[key].length)];
  return { es, en };
};
