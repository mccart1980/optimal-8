// Container conversion and exact existing triple-repeat edit of the approved
// bell recordings. No newly generated sounds or music.
import {execFileSync} from "node:child_process";
import {writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {BELL_MP3} from "../src/samples.js";
if(process.platform==="darwin"){
  const folder=mkdtempSync(join(tmpdir(),"fighter-bell-")),mp3=join(folder,"triple.mp3"),wav=join(folder,"triple.wav"),six=join(folder,"six.wav");
  try{
    writeFileSync(mp3,Buffer.from(BELL_MP3,"base64"));
    const convert=(src,dest,format)=>execFileSync("/usr/bin/afconvert",["-f",format,"-d","LEI16",src,dest],{stdio:"inherit"});
    convert("public/timekeeper/steel.mp3","ios/App/App/TimerSteel.caf","caff");
    convert("public/timekeeper/clacker.mp3","ios/App/App/TimerClacker.caf","caff");
    convert("public/timekeeper/bell.mp3","ios/App/App/TimerBell.caf","caff");
    convert(mp3,"ios/App/App/TimerRoundBell.caf","caff");
    convert(mp3,wav,"WAVE");
    execFileSync("python3",["-c",`import sys,wave
with wave.open(sys.argv[1],"rb") as src:
 p=src.getparams(); first=src.readframes(int(p.framerate*.75));src.rewind();full=src.readframes(p.nframes)
with wave.open(sys.argv[2],"wb") as dest:
 dest.setparams(p);dest.writeframes(first+full)`,wav,six],{stdio:"inherit"});
    convert(six,"ios/App/App/TimerDoneBell.caf","caff");
  }finally{rmSync(folder,{recursive:true,force:true});}
} else console.log("Notification bell conversion runs on macOS before compiling iOS.");
