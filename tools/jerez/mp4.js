// Contenedor ISO BMFF para una única pista AVC, progresiva y sin audio.
// El codificador del navegador entrega muestras AVCC en orden de presentación.
const bytes=(...v)=>new Uint8Array(v);
const u16=n=>bytes(n>>>8,n);
const u32=n=>bytes(n>>>24,n>>>16,n>>>8,n);
const zero=n=>new Uint8Array(n);
const ascii=s=>new TextEncoder().encode(s);
function join(...arrays) {
  const size=arrays.reduce((n,a)=>n+a.length,0);
  const buffer=new Uint8Array(size);
  let offset=0;
  for(const a of arrays){buffer.set(a,offset);offset+=a.length;}
  return buffer;
}
function box(name,...payload){
  const n=8+payload.reduce((s,p)=>s+p.length,0);
  return join(u32(n),ascii(name),...payload);
}
const full=(name,flags,...fields)=>box(name,u32(flags),...fields);
const identity=join(u32(65536),zero(12),u32(65536),zero(12),u32(0x40000000));

export function mp4(samples,config,width,height,fps) {
  const count=samples.length, ticks=60000, step=ticks/fps, total=step*count;
  if(!config || !count || !Number.isInteger(step))throw Error("Faltan datos de la pista de vídeo");
  const ftyp=box("ftyp",ascii("isom"),u32(512),ascii("isomiso2avc1mp41"));
  const mvhd=full("mvhd",0,zero(8),u32(ticks),u32(total),u32(65536),u16(256),zero(10),identity,zero(24),u32(2));
  const tkhd=full("tkhd",7,zero(8),u32(1),zero(4),u32(total),zero(16),identity,u32(width*65536),u32(height*65536));
  const mdhd=full("mdhd",0,zero(8),u32(ticks),u32(total),u16(0x15c1),zero(2));
  const hdlr=full("hdlr",0,zero(4),ascii("vide"),zero(12),ascii("Motorbike Manager\0"));
  const vmhd=full("vmhd",1,zero(8));
  const dinf=box("dinf",full("dref",0,u32(1),full("url ",1)));
  const avc=box("avc1",zero(6),u16(1),zero(16),u16(width),u16(height),u32(72<<16),u32(72<<16),
    zero(4),u16(1),zero(32),u16(24),u16(65535),box("avcC",config));
  const stsd=full("stsd",0,u32(1),avc);
  const stts=full("stts",0,u32(1),u32(count),u32(step));
  const sync=samples.flatMap((s,i)=>s.sync?[u32(i+1)]:[]);
  const stss=full("stss",0,u32(sync.length),...sync);
  const stsc=full("stsc",0,u32(1),u32(1),u32(count),u32(1));
  const stsz=full("stsz",0,zero(4),u32(count),...samples.map(s=>u32(s.data.length)));
  function movie(offset) {
    const stco=full("stco",0,u32(1),u32(offset));
    const stbl=box("stbl",stsd,stts,stss,stsc,stsz,stco);
    const minf=box("minf",vmhd,dinf,stbl);
    return box("moov",mvhd,box("trak",tkhd,box("mdia",mdhd,hdlr,minf)));
  }
  const header=movie(ftyp.length+movie(0).length+8);
  const length=samples.reduce((n,s)=>n+s.data.length,8);
  return new Blob([ftyp,header,u32(length),ascii("mdat"),...samples.map(s=>s.data)],{type:"video/mp4"});
}
