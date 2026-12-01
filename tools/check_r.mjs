import { compile } from '../src/speech.js'; import { sampleTracks, measureFormants } from '../src/engine.js';
import { PHRASES, ACCENTS } from '../src/accents.js';
for (const acc of ['ga','rp']) {
  const ph = PHRASES.find(p=>p.id==='car'); const {tracks,segs}=compile(ph.say[acc],{lang:ACCENTS[acc].lang});
  for (const s of segs.filter(s=>s.kind!=='C'||s.label==='ɹ')) {
    const p=sampleTracks(tracks,(s.start+s.end)/2); console.log(acc,s.label,measureFormants(p).peaks.slice(0,3).join('/'));
  }
}
