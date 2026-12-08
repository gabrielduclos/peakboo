import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";

const run=promisify(execFile);
export const MAX_AUDIO_SECONDS=300;
const formats={"audio/webm":"matroska","audio/mp4":"mov","audio/x-m4a":"mov","audio/ogg":"ogg","audio/mpeg":"mp3","audio/wav":"wav","audio/aac":"aac"};
let active=0;

// Inspect packet timelines as well as reported duration: streaming WebM
// recordings can lack container duration entirely. Never trust a client header.
export async function validateAudioDuration(bytes,mime){
  const format=formats[mime];
  if(!format||!Buffer.isBuffer(bytes)||!bytes.length)return "AUDIO_INVALID";
  if(active>=2)return "AUDIO_VALIDATION_UNAVAILABLE";
  active++;
  let dir;
  try{
    dir=await mkdtemp(join(tmpdir(),"pedrochat-audio-"));
    const path=join(dir,"audio");
    await writeFile(path,bytes,{mode:0o600});
    const {stdout}=await run("ffprobe",["-v","error","-protocol_whitelist","file,pipe","-f",format,"-select_streams","a","-show_packets","-show_format","-show_entries","packet=stream_index,pts_time,duration_time:format=duration","-of","json",path],{timeout:8000,maxBuffer:8*1024*1024,killSignal:"SIGKILL"});
    const {packets,format:metadata}=JSON.parse(stdout);
    if(!Array.isArray(packets)||!packets.length)return "AUDIO_INVALID";
    const timelines=new Map();
    for(const packet of packets){
      const pts=Number(packet.pts_time),duration=Number(packet.duration_time);
      if(!Number.isFinite(pts)||!Number.isFinite(duration)||duration<=0)return "AUDIO_INVALID";
      const t=timelines.get(packet.stream_index)||{start:pts,end:pts+duration,total:0};
      t.start=Math.min(t.start,pts);t.end=Math.max(t.end,pts+duration);t.total+=duration;
      timelines.set(packet.stream_index,t);
      if(t.end-t.start>MAX_AUDIO_SECONDS+1e-6||t.total>MAX_AUDIO_SECONDS+1e-6)return "AUDIO_TOO_LONG";
    }
    const reported=Number(metadata?.duration);
    if(Number.isFinite(reported)&&reported>MAX_AUDIO_SECONDS+1e-6)return "AUDIO_TOO_LONG";
    return null;
  }catch(error){
    return error?.code==="ENOENT"||error?.killed?"AUDIO_VALIDATION_UNAVAILABLE":"AUDIO_INVALID";
  }finally{
    try{if(dir)await rm(dir,{recursive:true,force:true});}finally{active--;}
  }
}
