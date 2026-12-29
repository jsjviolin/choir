// 사용법: node tools/encrypt.mjs <비밀번호> <날짜 예: 1/3> <원본 파일> [버튼 이름]
// 결과: scores/<무작위>.bin 을 만들고 scores/index.json 에 등록합니다. 원본 파일은 저장소에 넣지 마세요.
import {readFileSync,writeFileSync} from "node:fs";
import {randomBytes,webcrypto} from "node:crypto";
const [pw,date,file,label="악보 보기"]=process.argv.slice(2);
if(!pw||!date||!file){console.error("사용법: node tools/encrypt.mjs <비밀번호> <날짜> <파일> [이름]");process.exit(1)}
const s=webcrypto.subtle,salt=randomBytes(16),iv=randomBytes(12);
const base=await s.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]);
const key=await s.deriveKey({name:"PBKDF2",salt,iterations:310000,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt"]);
const ct=new Uint8Array(await s.encrypt({name:"AES-GCM",iv},key,readFileSync(file)));
const name=`scores/${randomBytes(6).toString("hex")}.bin`;
writeFileSync(name,Buffer.concat([salt,iv,ct]));
const type=/\.pdf$/i.test(file)?"application/pdf":/\.png$/i.test(file)?"image/png":"image/jpeg";
const idx=JSON.parse(readFileSync("scores/index.json","utf8"));
(idx[date]??=[]).push({label,file:name,type});
writeFileSync("scores/index.json",JSON.stringify(idx,null,1)+"\n");
console.log("등록:",date,label,name);
