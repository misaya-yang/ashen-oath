// Game keyboard/pointer codes, one 60-Hz input frame at a time. Shared by data and browser.
module.exports=function physicalFrame(i,name='motion'){
 if(name==='blade'){
  if(i>=15&&i<153&&(i-15)%23<3)return ['KeyJ'];
  if(i>=174&&i<183)return ['MouseHeavy'];
  return [];
 }
 if(name==='dive')return i===104?['Space']:i===134?['KeyO']:[];

 if(i<18)return ['KeyD'];
 if(i<20)return ['KeyD','ShiftLeft'];
 if(i<34)return ['KeyD'];
 if(i<36)return ['KeyD','Space'];
 if(i>=51&&i<53)return ['KeyU'];
 if(i<75)return ['KeyD'];
 if(i>=80&&i<=95)return ['KeyJ'];
 if(i>=105&&i<=108)return ['MouseHeavy'];
 if(i>=135&&i<=140)return ['KeyI'];
 return [];
};
