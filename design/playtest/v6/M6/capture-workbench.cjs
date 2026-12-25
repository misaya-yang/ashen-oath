// Activities in original, real skillbook only; candidate selectors added by its owning UI.
module.exports=async function({p,r,d,snap,book}){
 const result={actions:[],firstViewport:d.dimensions};const modal=p.locator('[data-panel=skills]');
 const visible=async selector=>{const n=modal.locator(selector);for(let i=0;i<await n.count();i++)if(await n.nth(i).isVisible())return n.nth(i);return null;};
 const press=async(sel,caption,shot=false)=>{const n=await visible(sel);if(!n)return null;const before=await n.getAttribute('aria-label')||await n.innerText();await n.focus();await p.keyboard.press('Enter');await p.clock.runFor(34);const s=await p.evaluate(book);result.actions.push({step:caption,before,headings:s.headings,page:s.dimensions,structure:s.structure,controls:s.controls.filter(c=>c.pressed==='true'||c.selected==='true')});if(shot)await snap(p,r,caption,s);return s;};
 if(r.variant==='before'){
  const old=await visible('.manual-nav button:nth-child(2)');if(old){await press('.manual-nav button:nth-child(2)','legacy-secondary',true);}return result;
 }
 if(require('node:fs').existsSync(require('node:path').join(__dirname,'workbench-selectors.json'))){const S=require('./workbench-selectors.json');for(const [sel,name,shot] of S.review||[]){
 const s=await press(sel,name,shot);
 if(r.mode==='savedBook'&&name==='quick-second'&&s){
 const old=await p.evaluate(()=>{const c=window.__ASHEN__.snapshot().campaign;return c.numberPins?.[c.profession??c.classId]?.[1]??null;});result.originalSecondaryPin=old;
 if(old&&await visible('button[data-release-pin="1"]')){
 await press('button[data-release-pin="1"]','genuine-restore-auto');
 const auto=await p.evaluate(()=>{const c=window.__ASHEN__.snapshot().campaign;return c.numberPins?.[c.profession??c.classId]?.[1]??null;});
 await press('button[data-pin="'+old+'"]','return-to-original-physical-key');
 const matched=await p.evaluate(()=>{const c=window.__ASHEN__.snapshot().campaign;return c.numberPins?.[c.profession??c.classId]?.[1]??null;});
 result.realPinEdit={before:old,auto,restored:matched};if(auto!==null||matched!==old)r.checks.push('Slot 2 restore-auto / reassignment did not return the original binding');
 }
 }
 }}
 return result;
};
