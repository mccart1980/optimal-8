// A server-side JPEG envelope gate. Photos are already re-encoded by the
// phone. Strip all APP/COM metadata (including EXIF/GPS and appended data),
// require bounded dimensions, and reject unrecognised segment structures.
// Not a full JPEG decoder; use a maintained isolated image decoder and
// resource limits on a production gateway as a separate deployment gate.
import {referenceJPEG} from "../src/physique-vision.js";
const bad=()=>{throw Error("This reference image could not be safely prepared. Choose a JPEG copy.")};
export function sanitizeReferenceJPEG(photo){
 const base64=referenceJPEG(photo).slice(23),b=Buffer.from(base64,"base64");
 if(b.toString("base64")!==base64||b.length<20||b.length>450000)bad();
 const pieces=[b.subarray(0,2)];let pos=2,frame=null,scans=0,segments=0;
 while(pos<b.length){
  if(++segments>512||b[pos]!==255)bad();
  const start=pos++;while(pos<b.length&&b[pos]===255)pos++;
  if(pos>=b.length)bad();
  const marker=b[pos++];
  if(marker===217){
   if(!frame||!scans||pos!==b.length)bad();
   pieces.push(b.subarray(start,pos));
   const cleaned=Buffer.concat(pieces);
   return {photo:"data:image/jpeg;base64,"+cleaned.toString("base64"),width:frame.width,height:frame.height};
  }
  if(pos+2>b.length)bad();
  const length=b.readUInt16BE(pos),end=pos+length;
  if(length<2||end>b.length)bad();
  const metadata=(marker>=224&&marker<=239)||marker===254;
  if(metadata){pos=end;continue}
  if(marker===192||marker===194){
   if(frame||length<11||b[pos+2]!==8)bad();
   const height=b.readUInt16BE(pos+3),width=b.readUInt16BE(pos+5),components=b[pos+7];
   if(!width||!height||width>720||height>720||![1,3].includes(components)||length!==8+3*components)bad();
   frame={width,height,components};
  }else if(marker===218){
   if(!frame||++scans>32||length<8)bad();
   const n=b[pos+2];if(n<1||n>frame.components||length!==6+2*n)bad();
   pieces.push(b.subarray(start,end));let q=end;
   // At the entropy boundary, FF00 is escaped and RST0...RST7 are valid.
   // Other markers return to the bounded segment parser.
   while(q<b.length){
    if(b[q]!==255){q++;continue}
    const markerStart=q;while(q<b.length&&b[q]===255)q++;
    if(q>=b.length)bad();
    if(b[q]===0||(b[q]>=208&&b[q]<=215)){q++;continue}
    q=markerStart;break;
   }
   if(q===end||q>=b.length)bad();
   pieces.push(b.subarray(end,q));pos=q;continue;
  }else if(![196,219,221].includes(marker))bad(); // Huffman, quantisation, restart interval
  if(marker===221&&length!==4)bad();
  pieces.push(b.subarray(start,end));pos=end;
 }
 bad();
}
