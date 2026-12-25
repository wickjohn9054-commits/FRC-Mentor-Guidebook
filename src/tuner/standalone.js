// Entry for a single file that runs outside Docusaurus. Models and pictures are packed in as base64.
import {mount} from './app.js';

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const pack = window.TUNER_ASSETS || {};
mount(document.getElementById('app'), {
  load: async (n) => {
    if (!pack[n]) throw new Error('Missing ' + n);
    return bytes(pack[n]);
  },
  pic: (n) => `data:image/webp;base64,${pack[`pic-${n}.webp`]}`,
});
