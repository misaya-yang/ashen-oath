// Keep lossy delivery MP4s and named evidence in their own folder. A long capture's
// numbered JPEG intermediates only survive when a failed run needs recovery.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');

function recordingSpool(enabled,parent=os.tmpdir()){
  const location=enabled?fs.mkdtempSync(path.join(parent,'dnf-m9-film-')):null;
  return {location,finish(frames,output,keepPartial=false){
    if(!location)return;
    const remove=()=>fs.rmSync(location,{recursive:true,force:true});
    if(frames<=3){if(!keepPartial||frames===0)remove();return;}
    const job=spawnSync('ffmpeg',['-v','error','-y','-framerate','125/18','-i',
      path.join(location,'%05d.jpg'),'-c:v','libx264','-preset','fast','-crf','27','-pix_fmt','yuv420p',output],{encoding:'utf8'});
    if(job.status!==0)throw Error('Recording encode failed; recover frames at '+location+': '+(job.error?.message||job.stderr));
    const sha=createHash('sha256').update(fs.readFileSync(output)).digest('hex');
    remove();
    return {frames,sha,nominalSeconds:frames*.144};
  }};
}
module.exports={recordingSpool};
