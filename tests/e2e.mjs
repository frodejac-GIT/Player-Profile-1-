// End-to-end check against a running app + fresh seeded database (mock providers, production mode).
// Usage: start the app with `next start > /tmp/next.log`, then:
//   MACHINE_ID=<from db:seed> node --env-file=.env.local tests/e2e.mjs
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import postgres from 'postgres';
const B=process.env.APP_URL??'http://localhost:3000', SECRET=process.env.MACHINE_SIGNING_SECRET, MACHINE=process.env.MACHINE_ID, LOG=process.env.SERVER_LOG??'/tmp/next.log';
const sql=postgres(process.env.DATABASE_URL);
let pass=0, failc=0; const ok=(c,m)=>{ if(c){pass++;console.log('  ✓',m);} else {failc++;console.log('  ✗',m);} };
const sign=b=>{const t=Math.floor(Date.now()/1000);return `t=${t},v1=${createHmac('sha256',SECRET).update(`${t}.${b}`).digest('hex')}`;};
const jar=()=>({c:''});
async function call(path,{method='GET',body,j,headers={}}={}){const h={...headers};if(body!==undefined){h['Content-Type']='application/json';}if(j?.c)h.cookie=j.c;
 const r=await fetch(B+path,{method,headers:h,body:body===undefined?undefined:(typeof body==='string'?body:JSON.stringify(body)),redirect:'manual'});
 const sc=r.headers.getSetCookie?.()||[];if(j&&sc.length)j.c=sc.map(s=>s.split(';')[0]).join('; ');
 const ct=r.headers.get('content-type')||'';const data=ct.includes('json')?await r.json():ct.includes('image')?await r.arrayBuffer():await r.text();return {status:r.status,data,headers:r.headers};}
const machine=(p,o)=>{const b=JSON.stringify(o);return call(p,{method:'POST',body:b,headers:{'X-FlyBY-Signature':sign(b)}});};

console.log('Machine → QR → join');
let r=await machine('/api/machine/sessions',{machineId:MACHINE,game:'501',maxPlayers:4});
ok(r.status===201&&r.data.joinUrl.includes('/join/'),'machine opens a session and gets a QR join URL');
const {sessionId,joinUrl}=r.data; const token=joinUrl.split('/join/')[1];
r=await call('/api/machine/sessions',{method:'POST',body:JSON.stringify({machineId:MACHINE})}); ok(r.status===401,'unsigned machine call is rejected');
r=await call('/join/'+token); ok(r.status===200&&r.data.includes('joining the game'),'join page opens in a plain browser');
r=await call('/join/garbage'); ok(r.data.includes('This game has ended'),'bad/expired QR token shows a friendly page');
const lisa=jar(), shako=jar(), emma=jar(), ola=jar();
r=await call('/api/join/'+token,{method:'POST',body:{},j:lisa}); ok(r.status===422,'guest must give a name');
r=await call('/api/join/'+token,{method:'POST',body:{guestName:'Lisa'},j:lisa}); ok(r.status===200&&r.data.seat===1&&lisa.c.includes('flyby_session'),'guest Lisa joins as player 1 and keeps a session');
const lisaId=r.data.playerId;
r=await call('/api/join/'+token,{method:'POST',body:{},j:lisa}); ok(r.data.seat===1,'joining twice keeps the same seat');
r=await call('/api/join/'+token,{method:'POST',body:{guestName:'Shako'},j:shako}); ok(r.data.seat===2,'Shako joins as player 2'); const shakoId=r.data.playerId;

console.log('Machine events');
const at=new Date().toISOString();
r=await machine('/api/machine/events',{type:'game.started',sessionId,game:'501',at}); ok(r.status===200,'game.started accepted');
const fin={type:'game.finished',sessionId,at,results:[{seat:1,rank:1,average:61.2,darts:45,count180:1,highestCheckout:121},{seat:2,rank:2,average:58,darts:48}]};
r=await machine('/api/machine/events',fin); ok(r.status===200,'game.finished accepted');
r=await machine('/api/machine/events',fin); ok(r.status===200,'retried event is idempotent');
const [lp]=await sql`select points,is_guest from players where id=${lisaId}`; ok(lp.points===120,`winner with one 180 got 120 points (got ${lp.points}), counted once`);
r=await machine('/api/machine/events',{type:'replay.ready',sessionId,seat:1,storageKey:'r/1.mp4',durationSeconds:14,highlight:'180'}); 
const [{n}]=await sql`select count(*)::int n from replays where session_id=${sessionId}`; ok(r.status===200&&n===0,'replay event accepted but ignored while replays are switched off (v1)');
r=await machine('/api/machine/events',{type:'game.finished',sessionId,at,results:[]}); ok(r.status===422,'invalid event payload is rejected');

console.log('Passwordless login upgrades the guest');
r=await call('/api/auth/otp/request',{method:'POST',body:{destination:'912 34 567'},j:lisa}); ok(r.status===200&&r.data.kind==='phone','OTP requested for a Norwegian number');
await new Promise(s=>setTimeout(s,300));
const code=[...readFileSync(LOG,'utf8').matchAll(/Your FlyBY code is (\d{6})/g)].pop()[1];
r=await call('/api/auth/otp/verify',{method:'POST',body:{destination:'+4791234567',code:'000000'===code?'111111':'000000'},j:lisa}); ok(r.status===401,'wrong code rejected');
r=await call('/api/auth/otp/verify',{method:'POST',body:{destination:'+4791234567',code},j:lisa}); ok(r.status===200&&r.data.playerId===lisaId&&/^FLY-/.test(r.data.playerCode),'right code turns guest Lisa into a full profile (same id, stats kept)');
const [lp2]=await sql`select is_guest,phone from players where id=${lisaId}`; ok(lp2.is_guest===false&&lp2.phone==='+4791234567','guest flag cleared and phone stored');

console.log('Invite: open list, split, reserve until 3');
const [venue]=await sql`select id from venues limit 1`;
const [bk]=await sql`insert into bookings (venue_id,host_player_id,concept,starts_at,duration_minutes,party_size,price_ore) values (${venue.id},${lisaId},'FLYBY Darts',now()+interval '3 days',90,4,79600) returning id`;
r=await call('/api/invites',{method:'POST',body:{bookingId:bk.id,theme:'Darts night',mode:'open',spots:4,pay:'split',confirm:'reserve',minPlayers:3,deadlineAt:new Date(Date.now()+2*864e5).toISOString(),message:'Loser buys nachos'},j:shako}); ok(r.status===403,'only the booker can invite for a booking');
r=await call('/api/invites',{method:'POST',body:{bookingId:bk.id,theme:'Darts night',mode:'open',spots:4,pay:'split',confirm:'reserve',minPlayers:3,deadlineAt:new Date(Date.now()+2*864e5).toISOString(),message:'Loser buys nachos'},j:lisa}); ok(r.status===201,'Lisa creates an open invite'); const inv=r.data.id;
r=await call('/i/'+inv); ok(r.data.includes('og:title')&&r.data.includes('invites you: Darts night at Oche Oslo'),'invite page has a social link preview title');
ok(r.data.includes('1 of 4 going'),'shows 1 of 4 going');
r=await call(`/i/${inv}/opengraph-image`); ok(r.status===200&&r.headers.get('content-type')==='image/png'&&r.data.byteLength>5000,'share image renders as PNG');
r=await call(`/api/invites/${inv}/respond`,{method:'POST',body:{response:'going'},j:emma}); ok(r.status===422,'guest RSVP needs a name');
r=await call(`/api/invites/${inv}/respond`,{method:'POST',body:{response:'going',guestName:'Emma'},j:emma}); ok(r.data.state==='reserved','Emma joins – still reserved (2/3)');
r=await call(`/api/invites/${inv}/respond`,{method:'POST',body:{response:'going',guestName:'Ola'},j:ola}); ok(r.data.state==='confirmed','Ola joins – minimum reached, confirmed');
const [b2]=await sql`select status from bookings where id=${bk.id}`; ok(b2.status==='confirmed','booking is now confirmed');
await call(`/api/invites/${inv}/respond`,{method:'POST',body:{response:'going',guestName:'Nora'},j:jar()});
r=await call(`/api/invites/${inv}/respond`,{method:'POST',body:{response:'going',guestName:'Extra'},j:jar()}); ok(r.status===409,'list full at 4 spots');

console.log('Food: table tab rules + split + chip-ins');
r=await call('/api/orders',{method:'POST',body:{bookingId:bk.id,kind:'table',items:[{sku:'beer',name:'Pilsner',unitPriceOre:9800,quantity:6}]},j:shako}); ok(r.status===403,'non-booker cannot order to the table tab');
r=await call('/api/orders',{method:'POST',body:{bookingId:bk.id,kind:'personal',items:[{sku:'ipa',name:'Craft IPA',unitPriceOre:11800,quantity:2}]},j:shako}); ok(r.status===201,'non-booker orders on own tab');
r=await call('/api/orders',{method:'POST',body:{bookingId:bk.id,kind:'table',items:[{sku:'beer',name:'Pilsner',unitPriceOre:9800,quantity:6},{sku:'nachos',name:'Nachos',unitPriceOre:13900,quantity:2}]},j:lisa}); ok(r.status===201,'booker orders to the table tab'); const tab=r.data.tabId;
await sql`update players set email='shako@example.com' where id=${shakoId}`;
r=await call(`/api/tabs/${tab}/split`,{method:'POST',body:{people:[shakoId],mode:'even',tone:'cheeky',preferredChannel:'vipps',venueName:'Oche Oslo',results:{[shakoId]:{rank:2,average:'58.0',highlight:'nailed a 121 checkout'}}},j:shako}); ok(r.status===403,'only the booker can split');
r=await call(`/api/tabs/${tab}/split`,{method:'POST',body:{people:[shakoId],mode:'even',tone:'cheeky',preferredChannel:'vipps',venueName:'Oche Oslo',results:{[shakoId]:{rank:2,average:'58.0',highlight:'nailed a 121 checkout'}}},j:lisa});
const total=6*9800+2*13900; ok(r.status===200&&Object.values(r.data.shares).reduce((a,b)=>a+b,0)===total,'split adds up to the table total exactly');
ok(r.data.sent.length===1&&r.data.sent[0].channel==='email'&&r.data.sent[0].amountOre===total/2,'Shako (no phone) falls back to email for his half');
const log=readFileSync(LOG,'utf8'); ok(log.includes('[email:mock] → shako@example.com')&&log.includes('silver medal'),'cheeky chip-in email with his ranking was sent');
const [ci]=await sql`select id,status from chip_ins order by created_at desc limit 1`; ok(ci.status==='sent','chip-in recorded as sent');
r=await call('/pay/'+ci.id); ok(r.data.includes('silver medal')&&r.data.includes('NOK 433'),'pay page shows the message and amount');
r=await call('/api/pay/'+ci.id,{method:'POST'}); ok(r.status===501,'production refuses to mark payments paid without a real provider');
r=await call('/api/webhooks/vipps',{method:'POST',body:{reference:ci.id,name:'CAPTURED'}}); ok(r.status===501,'unsigned payment webhook is refused in production');
const [ci2]=await sql`select status from chip_ins where id=${ci.id}`; ok(ci2.status==='sent','chip-in stays unpaid until a real payment confirms it');
console.log(`\n${pass} passed, ${failc} failed`); await sql.end(); process.exit(failc?1:0);
