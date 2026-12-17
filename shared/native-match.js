// Framed UE datagrams for players on TCP-only networks. No user-supplied host/port.
import {createSocket} from 'node:dgram';
export function attachMatch(server,lobby){
 const active=new Set();
 server.on('upgrade',(req,socket,head)=>{
  socket.on('error',()=>socket.destroy());
  const code=req.headers['x-match-code'], ticket=req.headers.authorization?.match(/^Bearer ([0-9a-f]{48})$/)?.[1];
  const port=lobby?.match(code,ticket);
  if(!port||req.method!=='GET'||req.url!=='/native/match'||req.headers.upgrade!=='khvosh-1'||
     head.length||active.has(ticket)||active.size>=128||!req.socket.encrypted){
   socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');return;
  }
  active.add(ticket);
  const udp=createSocket('udp4');
  const stop=()=>socket.destroy();
  let budget=600,buffer=Buffer.alloc(0);
  const check=setInterval(()=>{budget=600;if(lobby.match(code,ticket)!==port)stop()},1000);
  socket.once('close',()=>{active.delete(ticket);clearInterval(check);try{udp.close()}catch{}});
  socket.on('end',stop);socket.setTimeout(75000,stop);socket.setNoDelay(true);
  udp.on('error',stop);
  udp.on('message',data=>{
   if(!data.length||data.length>4096||socket.writableLength>262144)return;
   const packet=Buffer.allocUnsafe(data.length+2);
   packet.writeUInt16BE(data.length);data.copy(packet,2);socket.write(packet);
  });
  socket.pause();
  udp.connect(port,'127.0.0.1',()=>{
   if(socket.destroyed)return;
   socket.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: khvosh-1\r\n\r\n');
   socket.on('data',data=>{
    if(lobby.match(code,ticket)!==port)return stop();
    buffer=Buffer.concat([buffer,data]);
    while(buffer.length>=2){
     const n=buffer.readUInt16BE();
     if(!n||n>4096)return stop();
     if(buffer.length<n+2)break;
     if(--budget<0)return stop();
     udp.send(buffer.subarray(2,2+n));buffer=buffer.subarray(2+n);
    }
   });
   socket.resume();
  });
 });
}
