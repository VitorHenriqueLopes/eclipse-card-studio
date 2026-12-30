// Original audio preparation: ADX type 3 and AFS2 bank, not a cue-table generator.
function encodeAdx(samples,rate=32000){
 const blockCount=Math.ceil(samples.length/32),header=40,b=new Uint8Array(header+(blockCount+1)*18),v=new DataView(b.buffer);
 v.setUint16(0,0x8000);v.setUint16(2,header-4);b[4]=3;b[5]=18;b[6]=4;b[7]=1;v.setUint32(8,rate);v.setUint32(12,samples.length);v.setUint16(16,500);b[18]=3;b.set(new TextEncoder().encode('(c)CRI'),header-6);
 const aa=Math.SQRT2-Math.cos(2*Math.PI*500/rate),bb=Math.SQRT2-1,cc=(aa-Math.sqrt((aa+bb)*(aa-bb)))/bb;
 const c1=Math.floor(cc*8192),c2=Math.floor(-cc*cc*4096),clamp=x=>Math.max(-32768,Math.min(32767,x));
 let h1=0,h2=0;
 for(let i=0;i<blockCount;i++){
   let p1=h1,p2=h2,max=0,block=[];
   for(let j=0;j<32;j++){const x=clamp(Math.round((samples[i*32+j]||0)*32767)),pred=(c1*p1+c2*p2)>>12;block.push(x);max=Math.max(max,Math.abs(x-pred));p2=p1;p1=x}
   let scale=Math.max(1,Math.ceil(max/7));const off=header+i*18;v.setUint16(off,scale);
   for(let j=0;j<32;j++){const pred=(c1*h1+c2*h2)>>12,q=Math.max(-8,Math.min(7,Math.round((block[j]-pred)/scale)));h2=h1;h1=clamp(pred+q*scale);b[off+2+(j>>1)]|=(q&15)<<(j%2?0:4)}
 }
 v.setUint16(header+blockCount*18,0x8001);v.setUint16(header+blockCount*18+2,14);
 return b;
}
function buildAwb(entries){
 const n=entries.length;if(n<1||n>65535)throw Error('Quantidade de faixas inválida.');const align=32,round=x=>Math.ceil(x/align)*align,head=16+n*2+(n+1)*4;let pos=round(head);const starts=[],ends=[];for(const a of entries){starts.push(pos);ends.push(pos+a.length);pos=round(pos+a.length)}
 const b=new Uint8Array(ends.at(-1)),v=new DataView(b.buffer);b.set(new TextEncoder().encode('AFS2'));b[4]=2;b[5]=4;b[6]=2;v.setUint32(8,n,true);v.setUint16(12,align,true);
 const o=16+n*2;for(let i=0;i<n;i++){v.setUint16(16+i*2,i,true);v.setUint32(o+i*4,i===0?starts[0]:ends[i-1],true);b.set(entries[i],starts[i])}v.setUint32(o+n*4,ends.at(-1),true);return b;
}
