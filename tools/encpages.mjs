// 사용법: node tools/encpages.mjs <비밀번호> <날짜> <버튼 이름> <쪽1.jpg> <쪽2.jpg> ...
// 여러 쪽 사진을 하나로 묶어 암호화합니다(사이트 안에서 바로 보이게). 원본 사진은 저장소에 넣지 마세요.
import {readFileSync,writeFileSync} from "node:fs";
import {randomBytes,webcrypto} from "node:crypto";
const [pw,date,label,...files]=process.argv.slice(2);
if(!pw||!date||!files.length){console.error("사용법: node tools/encpages.mjs <비밀번호> <날짜> <이름> <사진...>");process.exit(1)}
const parts=files.map(f=>readFileSync(f));
const head=Buffer.from(JSON.stringify({pages:parts.map(p=>p.length)}));
const len=Buffer.alloc(4);len.writeUInt32BE(head.length);
const plain=Buffer.concat([len,head,...parts]);
const s=webcrypto.subtle,salt=randomBytes(16),iv=randomBytes(12);
const base=await s.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]);
const key=await s.deriveKey({name:"PBKDF2",salt,iterations:310000,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt"]);
const ct=new Uint8Array(await s.encrypt({name:"AES-GCM",iv},key,plain));
const name=`scores/${randomBytes(6).toString("hex")}.bin`;
writeFileSync(name,Buffer.concat([salt,iv,ct]));
const idx=JSON.parse(readFileSync("scores/index.json","utf8"));
(idx[date]??=[]).push({label,file:name,type:"pages"});
writeFileSync("scores/index.json",JSON.stringify(idx,null,1)+"\n");
console.log("등록:",date,label,name,files.length+"쪽",(plain.length/1e6).toFixed(1)+"MB");
