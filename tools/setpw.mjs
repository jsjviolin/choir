// 사용법: node tools/setpw.mjs <비밀번호>
// 입구 비밀번호 확인용 파일 scores/check.json 을 만듭니다. 비밀번호를 바꾸면 악보 파일도 새 비밀번호로 다시 암호화해야 합니다.
import {writeFileSync} from "node:fs";
import {randomBytes,webcrypto} from "node:crypto";
const pw=process.argv[2];if(!pw){console.error("비밀번호를 적어 주세요");process.exit(1)}
const s=webcrypto.subtle,salt=randomBytes(16),iv=randomBytes(12);
const base=await s.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]);
const key=await s.deriveKey({name:"PBKDF2",salt,iterations:310000,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt"]);
const ct=new Uint8Array(await s.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode("gloria")));
writeFileSync("scores/check.json",JSON.stringify({d:Buffer.concat([salt,iv,ct]).toString("base64")}));console.log("scores/check.json 저장");
