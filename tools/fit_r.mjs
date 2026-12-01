import { measureFormants } from '../src/engine.js';
import { VOWELS } from '../src/vowels.js';
let best=[];
const base = VOWELS.en['ə'];
for (let tip=30;tip<=38;tip+=1) for (const td of [0.5,0.6,0.7,0.8,1.0]) for (const back of [12,14,16]) for (const bd of [0.6,0.8,1.0,5]) for (const lip of [0.6,0.8,1.0]) {
  const {peaks}=measureFormants({tongueIdx:base.tongueIdx,tongueDiam:base.tongueDiam,tipIdx:tip,tipDiam:td,backIdx:back,backDiam:bd,lip});
  if(peaks.length<3)continue;
  const e=Math.log(peaks[0]/480)**2+Math.log(peaks[1]/1350)**2+2*Math.log(peaks[2]/1700)**2;
  best.push([e,tip,td,back,bd,lip,peaks.slice(0,3).join('/')]);
}
best.sort((a,b)=>a[0]-b[0]);console.log(best.slice(0,6));
console.log(JSON.stringify(Object.fromEntries(Object.entries(VOWELS.es).map(([k,v])=>[k,[v.tongueIdx,v.tongueDiam,v.lip]]))));
