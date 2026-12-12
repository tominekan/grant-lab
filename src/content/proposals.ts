/** Made-up project titles, so funded and missed proposals read as projects rather than numbers. */

const BOLD_SUBJECTS = [
  'Slime molds', 'Octopus skin', 'Spider silk', 'Mushroom roots', 'Whale song', 'Crows', 'Moss',
  'Glowing bacteria', 'Ant colonies', 'Lightning', 'Folk songs', 'Origami', 'Honeybee dances', 'Sea sponges',
  'Beaver dams', 'Bird nests', 'Cave paintings', 'Beetle shells', 'Desert sand', 'Eggshells', 'Firefly lights',
  'Frog calls', 'Gecko feet', 'Jellyfish', 'Knitting patterns', 'Lullabies', 'Magnetic dust', 'Maple seeds',
  'Northern lights', 'Old ship logs', 'Parrots', 'Pine cones', 'Puppets', 'Sea shells', 'Shadows', 'Snail trails',
  'Snowflakes', 'Soap bubbles', 'Squid ink', 'Sunflowers', 'Termite mounds', 'Tidal pools', 'Tree rings', 'Tumbleweeds',
  'Volcanic ash', 'Wasp nests', 'Wind chimes', 'Yeast',
];
const BOLD_USES = [
  'as city planners', 'as a hospital alarm', 'as a model for traffic', 'for cleaning rivers', 'as a sleep aid',
  'as building material', 'as an earthquake warning', 'for finding buried pipes', 'as a new kind of computer',
  'for farming in deserts', 'as a language lesson', 'for storing electricity', 'as a guide to friendship',
  'as a weather forecast', 'as a secret code', 'as a map of the past', 'as a cure for boredom', 'as a tool for surgeons',
  'as a clock', 'as a model of the economy', 'as a water filter', 'as a teacher of mathematics', 'as a test for pollution',
  'as a way to calm crowds', 'as a guide for robots', 'as insulation', 'as a memory aid', 'as a new kind of glue',
  'as a fire alarm', 'as a source of medicine', 'as a theory of art', 'as a voting system', 'for cooling buildings',
  'for finding lost hikers', 'for growing food in space', 'for landing on Mars', 'for mending bones', 'for quieter airplanes',
  'for recycling plastic', 'for repairing roads', 'for safer bridges', 'for sending messages', 'for stopping floods',
  'for teaching empathy', 'for tracking storms', 'for treating anxiety', 'for understanding dreams',
];
const STEADY_METHODS = [
  'Better measurements of', 'A ten-year study of', 'A second look at', 'Mapping', 'Cheaper ways to track',
  'Long-term data on', 'A larger study of', 'New statistics for', 'Early signs of', 'A shared database on',
  'Regional differences in', 'What slows down', 'A national survey of', 'Checking past results on', 'Computer models of',
  'Faster tests for', 'Hidden patterns in', 'How weather affects', 'Local causes of', 'Open questions about',
  'Public records of', 'Safer ways to study', 'The daily cost of', 'Tracing the causes of', 'Who is most affected by',
  'A field guide to', 'Better forecasts of', 'A new theory of', 'What we still don’t know about', 'Small-town records of',
];
const STEADY_TOPICS = [
  'coastal erosion', 'antibiotic resistance', 'battery wear', 'childhood asthma', 'bridge corrosion', 'soil loss',
  'river pollution', 'migraines', 'wildfire smoke', 'bee decline', 'glacier melt', 'hearing loss', 'crop disease',
  'urban heat', 'bone healing', 'memory loss', 'seasonal flu', 'acid rain', 'algae blooms', 'allergies', 'back pain',
  'bird migration', 'bridge vibration', 'city noise', 'concrete cracks', 'coral bleaching', 'dam leaks', 'deforestation',
  'diabetes', 'drought', 'dust storms', 'eye strain', 'fish decline', 'flash floods', 'food poisoning', 'food waste',
  'forest regrowth', 'frost damage', 'groundwater loss', 'harbor silt', 'heart disease', 'high blood pressure',
  'indoor air quality', 'infant sleep', 'insect bites', 'invasive weeds', 'jet lag', 'joint pain', 'kidney stones',
  'landslides', 'lead in water', 'light pollution', 'malaria', 'microplastics', 'muscle loss', 'night blindness',
  'ocean warming', 'ozone levels', 'pipe corrosion', 'plant viruses', 'pollen counts', 'potholes', 'power cuts',
  'premature birth', 'rail wear', 'reading difficulties', 'road dust', 'rust', 'salt marsh loss', 'sea level rise',
  'skin infections', 'sleep loss', 'stroke recovery', 'tooth decay', 'vitamin deficiency', 'wetland loss',
];

/** Novelty (0–1) from which a proposal counts as a bold idea. */
export const BOLD_NOVELTY = 0.66;

/**
 * Every proposal in a game gets its own title: ids keep counting from year to year (about 2,050 over
 * ten years) and each pair of lists has more combinations than that. Going once around `first` moves
 * `second` on by one, so a pair can't come up twice; the step of 7 keeps neighbours from sounding alike.
 */
export function proposalTitle({ id, novelty }: { id: number; novelty: number }): string {
  const [first, second] = novelty >= BOLD_NOVELTY ? [BOLD_SUBJECTS, BOLD_USES] : [STEADY_METHODS, STEADY_TOPICS];
  const i = id % first.length;
  return `${first[i]} ${second[(Math.floor(id / first.length) + i * 7) % second.length]}`;
}
