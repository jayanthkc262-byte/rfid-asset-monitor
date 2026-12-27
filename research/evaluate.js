// Paired, synthetic stress probes. These are not estimates of field accuracy.
import { novelty,wave } from '../web/engine.js'
let flags={unchanged:0,heat:0,humidity:0};
for(let j=0;j<100;j++){
 let end=Date.UTC(2026,0,1)+j*3600000
 let a=Array.from({length:61},(_,i)=>{
 const t=end+(i-60)*120000,[c,rh]=wave(t)
 return {t,c,rh,valid:true}
 })
 let latest=a.pop()
 for(let [k,delta] of Object.entries({unchanged:{},heat:{c:latest.c+10},humidity:{rh:latest.rh+25}})){
   if(novelty([...a,{...latest,...delta}]).unusual)flags[k]++
 }
}
console.log('Flags per 100 deterministic synthetic windows per condition', flags)
