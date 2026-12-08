import {test} from "node:test";
import assert from "node:assert/strict";
import {validateAudioDuration} from "./audio-duration.mjs";

function wav(seconds){
  const sampleRate=8000,bytes=seconds*sampleRate;
  const buffer=Buffer.alloc(44+bytes,128);
  buffer.write("RIFF",0);buffer.writeUInt32LE(36+bytes,4);buffer.write("WAVEfmt ",8);
  buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22);
  buffer.writeUInt32LE(sampleRate,24);buffer.writeUInt32LE(sampleRate,28);
  buffer.writeUInt16LE(1,32);buffer.writeUInt16LE(8,34);buffer.write("data",36);buffer.writeUInt32LE(bytes,40);
  return buffer;
}
test("audio upload accepts 300 seconds and rejects 301 seconds and invalid bytes",async()=>{
  assert.equal(await validateAudioDuration(wav(1),"audio/wav"),null);
  assert.equal(await validateAudioDuration(wav(300),"audio/wav"),null);
  assert.equal(await validateAudioDuration(wav(301),"audio/wav"),"AUDIO_TOO_LONG");
  assert.equal(await validateAudioDuration(Buffer.from("not audio"),"audio/webm"),"AUDIO_INVALID");
});
