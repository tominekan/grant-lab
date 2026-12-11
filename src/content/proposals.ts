/** Made-up project titles, so funded and missed proposals read as projects rather than numbers. */

const BOLD_SUBJECTS = [
  'Slime molds', 'Octopus skin', 'Spider silk', 'Mushroom roots', 'Whale song', 'Crows', 'Moss',
  'Glowing bacteria', 'Ant colonies', 'Lightning', 'Folk songs', 'Origami', 'Honeybee dances', 'Sea sponges',
];
const BOLD_USES = [
  'as city planners', 'as a hospital alarm', 'as a model for traffic', 'for cleaning rivers', 'as a sleep aid',
  'as building material', 'as an earthquake warning', 'for finding buried pipes', 'as a new kind of computer',
  'for farming in deserts', 'as a language lesson', 'for storing electricity', 'as a guide to friendship',
];
const STEADY_METHODS = [
  'Better measurements of', 'A ten-year study of', 'A second look at', 'Mapping', 'Cheaper ways to track',
  'Long-term data on', 'A larger study of', 'New statistics for', 'Early signs of', 'A shared database on',
  'Regional differences in', 'What slows down',
];
const STEADY_TOPICS = [
  'coastal erosion', 'antibiotic resistance', 'battery wear', 'childhood asthma', 'bridge corrosion', 'soil loss',
  'river pollution', 'migraines', 'wildfire smoke', 'bee decline', 'glacier melt', 'hearing loss', 'crop disease',
  'urban heat', 'bone healing', 'memory loss', 'seasonal flu',
];

/** Novelty (0–1) from which a proposal counts as a bold idea. */
export const BOLD_NOVELTY = 0.66;

/**
 * The same proposal always gets the same title. Each pair of lists has lengths with no common
 * factor, so about 180 proposals in a row get different titles.
 */
export function proposalTitle(p: { id: number; novelty: number }): string {
  const [first, second] = p.novelty >= BOLD_NOVELTY ? [BOLD_SUBJECTS, BOLD_USES] : [STEADY_METHODS, STEADY_TOPICS];
  return `${first[p.id % first.length]} ${second[p.id % second.length]}`;
}
