// Container conversion of the user's existing approved bell; no new sound.
import {execFileSync} from "node:child_process";
if(process.platform==="darwin"){
  execFileSync("/usr/bin/afconvert",["-f","caff","-d","LEI16","public/timekeeper/bell.mp3","ios/App/App/TimerBell.caf"],{stdio:"inherit"});
} else console.log("Notification bell conversion runs on macOS before compiling iOS.");
