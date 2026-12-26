// All chapters, in order. Each file in lessons/ holds the chapters of one part.
import start from './lessons/start.js';
import numbers from './lessons/numbers.js';
import field from './lessons/field.js';
import robot from './lessons/robot.js';
import live from './lessons/live.js';
import more from './lessons/more.js';

const part = (name, chapters) => chapters.map((c) => ({part: name, ...c}));
export const chapters = [
  ...part('Getting started', start),
  ...part('Numbers and words', numbers),
  ...part('The robot on the field', field),
  ...part('Parts of the robot', robot),
  ...part('Working with a live robot', live),
  ...part('Making it yours', more),
];
