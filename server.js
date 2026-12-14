import express from 'express';
import http from 'http';
import {Server} from 'socket.io';
import {Chess} from 'chess.js';
import {randomBytes} from 'crypto';
const app=express(), server=http.createServer(app), io=new Server(server);
app.use(express.static('public'));
const rooms=new Map(),users=new Map();
const durations={bullet:60,blitz:300,rapid:600,classical:1800,unlimited:0};
const clean=s=>String(s||'Player').replace(/[<>\x00-\x1f]/g,'').trim().slice(0,22)||'Player';
const code=()=>{let c;do{c=randomBytes(4).toString('hex').slice(0,6).toUpperCase()}while(rooms.has(c));return c};
function clock(r){const c={...r.remaining};if(r.started&&!r.result&&r.limit)c[r.game.turn()]=Math.max(0,c[r.game.turn()]-(Date.now()-r.clockAt)/1000);return c}
function timeout(r){if(!r.started||r.result||!r.limit)return;const c=clock(r),loser=r.game.turn();if(c[loser]===0){r.remaining=c;r.result={reason:'time',winner:loser==='w'?'b':'w'}}}
function payload(r){timeout(r);return {code:r.code,fen:r.game.fen(),moves:r.game.history({verbose:true}).map(m=>({san:m.san,from:m.from,to:m.to,color:m.color})),players:Object.fromEntries(['w','b'].map(k=>[k,r.players[k]?{name:r.players[k].name,connected:!!r.players[k].socket}:null])),started:r.started,mode:r.mode,remaining:clock(r),result:r.result,offer:r.offer,chat:r.chat.slice(-40)}}
const sync=r=>io.to(r.code).emit('state',payload(r));
function detach(s){const u=users.get(s.id);if(!u)return;users.delete(s.id);s.leave(u.code);const r=rooms.get(u.code);if(r?.players[u.color]?.socket===s.id){r.players[u.color].socket=null;sync(r)}}
function seat(s,r,color,name,token){const p=r.players[color];if(p?.socket&&p.socket!==s.id){const old=io.sockets.sockets.get(p.socket);if(old){old.leave(r.code);users.delete(old.id);old.emit('notice','Seat reconnected on another device')}}detach(s);r.players[color]={name:clean(name||p?.name),token:token||p?.token||randomBytes(16).toString('hex'),socket:s.id};users.set(s.id,{code:r.code,color});s.join(r.code);if(r.players.w&&r.players.b&&!r.started){r.started=true;r.clockAt=Date.now()}s.emit('joined',{code:r.code,color,token:r.players[color].token});sync(r)}
io.on('connection',s=>{
 s.on('create',({name,mode}={})=>{const m=Object.hasOwn(durations,mode)?mode:'blitz',limit=durations[m];const r={code:code(),game:new Chess(),players:{w:null,b:null},started:false,mode:m,limit,remaining:{w:limit,b:limit},clockAt:Date.now(),result:null,offer:null,chat:[],created:Date.now(),votes:new Set()};rooms.set(r.code,r);seat(s,r,'w',name)});
 s.on('join',({code:raw,name,token}={})=>{const r=rooms.get(String(raw||'').toUpperCase().trim());if(!r)return s.emit('notice','Room not found. Check the six-character code.');const previous=['w','b'].find(c=>token&&r.players[c]?.token===token);if(previous)return seat(s,r,previous,r.players[previous].name,token);if(r.players.b)return s.emit('notice','Room is full.');seat(s,r,'b',name)});
 s.on('resume',({code,token}={})=>{const r=rooms.get(String(code||'').toUpperCase()),c=['w','b'].find(c=>token&&r?.players[c]?.token===token);if(!c)return s.emit('notice','Your previous room is unavailable.');seat(s,r,c,r.players[c].name,token)});
 s.on('move',({from,to,promotion}={})=>{const u=users.get(s.id),r=rooms.get(u?.code);if(!r||!r.started||r.result||r.game.turn()!==u.color)return s.emit('notice','Not your turn.');timeout(r);if(r.result)return sync(r);const remaining=clock(r);let m;try{m=r.game.move({from,to,promotion:promotion||'q'})}catch{return s.emit('notice','Illegal move.')}if(!m)return s.emit('notice','Illegal move.');r.remaining=remaining;r.clockAt=Date.now();r.offer=null;if(r.game.isGameOver())r.result={reason:r.game.isCheckmate()?'checkmate':'draw',winner:r.game.isCheckmate()?(r.game.turn()==='w'?'b':'w'):null};sync(r)});
 s.on('resign',()=>{const u=users.get(s.id),r=rooms.get(u?.code);if(!r||!r.started||r.result)return;r.result={reason:'resignation',winner:u.color==='w'?'b':'w'};sync(r)});
 s.on('draw',()=>{const u=users.get(s.id),r=rooms.get(u?.code);if(!r||!r.started||r.result)return;if(r.offer&&r.offer!==u.color){r.result={reason:'agreement',winner:null};r.offer=null}else r.offer=u.color;sync(r)});
 s.on('rematch',()=>{const u=users.get(s.id),r=rooms.get(u?.code);if(!r||!r.result||!r.players.w||!r.players.b)return;r.votes.add(u.color);if(r.votes.size===2){r.game=new Chess();r.remaining={w:r.limit,b:r.limit};r.clockAt=Date.now();r.result=null;r.offer=null;r.votes.clear()}sync(r)});
 s.on('chat',value=>{const u=users.get(s.id),r=rooms.get(u?.code);if(!r)return;const msg=String(value||'').replace(/[<>\x00-\x1f]/g,'').trim().slice(0,180);if(msg){r.chat.push({name:r.players[u.color].name,text:msg});sync(r)}});
 s.on('leave',()=>{detach(s);s.emit('left')});s.on('disconnect',()=>detach(s));
});
app.get('/health',(q,res)=>res.json({ok:true,rooms:rooms.size}));
setInterval(()=>{for(const r of rooms.values()){if(!r.result&&r.started&&r.limit){timeout(r);if(r.result)sync(r);else io.to(r.code).emit('clock',clock(r))}if(Date.now()-r.created>86400000&&!r.players.w?.socket&&!r.players.b?.socket)rooms.delete(r.code)}},1000).unref();
server.listen(process.env.PORT||3000,'0.0.0.0');
