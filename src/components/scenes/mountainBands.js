import { Fern, Frailejon, Ichu, Kapok, Orchid, Palm, Rocks, SnowRocks, StoneHouse } from './mountainArt';

// Lowest band first. `trees` are what grows there, `near` the small things that
// fit beside the trail even on a phone.
export const BANDS = [
  { upTo: 0.3, colors: ['#0f5a37', '#136b41', '#187a4b', '#1d8a55', '#26995f'], trees: [Palm, Kapok, Palm, Kapok], near: [Fern, Orchid, Fern] },
  { upTo: 0.52, colors: ['#2a7a55', '#33895f', '#3f986a', '#4da777', '#61b586'], trees: [Kapok, Frailejon, Kapok], near: [Orchid, Fern, Ichu] },
  { upTo: 0.7, colors: ['#8a8742', '#99954a', '#a9a355', '#b8b062', '#c7be72'], trees: [Frailejon, StoneHouse, Frailejon, Frailejon], near: [Ichu, Rocks, Ichu] },
  { upTo: 0.86, colors: ['#6b6f82', '#777c90', '#848a9e', '#9197ab', '#9fa5b8'], trees: [Rocks, StoneHouse, Rocks], near: [Rocks, Ichu, Rocks] },
  { upTo: 9, colors: ['#b9cbe6', '#cad9ef', '#dae5f6', '#e9f1fb', '#fbfdff'], trees: [SnowRocks], near: [SnowRocks] },
];
