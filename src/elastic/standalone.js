import {mount} from './app.js';
import {Stage} from './stage.js';

const at = new URL('.', document.currentScript?.src || location.href).pathname;
const load = async (n) => (await fetch(at + 'elastic-scene/' + n)).arrayBuffer();
window.stopElastic = mount(document.getElementById('app'), {base: at, Stage: /nostage/.test(location.search) ? null : Stage, load});
