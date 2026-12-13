import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {STAND_TYPES} from '../../src/components/race3d/standModel.js'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
import fs from 'node:fs'
import {TRACKS} from '../../src/data/circuitPaths/tracks.js'
import {buildTrackModel,pitLaneAtScale} from '../../src/utils/trackModel.js'
import {venuePlan,occupies} from '../../src/components/race3d/grandstands.js'
const names=['Buriram · Chang','Goiânia','Austin · COTA','Jerez','Le Mans','Barcelona-Catalunya','Mugello','Balaton Park','Brno','Assen','Sachsenring','Silverstone','MotorLand Aragón','Misano','Red Bull Ring','Motegi','Mandalika','Phillip Island','Sepang','Lusail','Portimão · Algarve','Valencia · Cheste','Most','Donington Park','Magny-Cours','Cremona','Estoril']
const db={}
let i=0
for(const [id,t] of Object.entries(TRACKS)){
 const m=buildTrackModel(t), k=m.metersPerUnit, pit=pitLaneAtScale(m,1)
 const meters=([x,z])=>[+(x*k).toFixed(4),+(z*k).toFixed(4)]
 const ref=venuePlan(m).filter(s=>!(s.main&&s.side===pit.side)&&!pit.points.some(([x,z])=>occupies(s,x*k,z*k,14))).map(s=>{
 const u=s.nz*s.width/2,v=-s.nx*s.width/2
 return [[s.x-u,s.z-v],[s.x+u,s.z+v]].map(p=>p.map(c=>+c.toFixed(2)))
 })
 db[id]={id,name:names[i++],length:m.lengthM,mpu:k,p:m.pts.map(meters),pit:pit.points.map(meters),ref}
}
const read=name=>fs.readFileSync(name,'utf8')
const layoutPath='../../src/data/gradas.json'
const layout=fs.existsSync(layoutPath)?JSON.parse(read(layoutPath)):null
const result=await build({absWorkingDir:process.cwd(),entryPoints:['viewer.js'],bundle:true,format:'iife',define:{'import.meta.url':'undefined'},globalName:'Grandstands',minify:true,write:false,legalComments:'inline'})
const thumbs={}
for(const key of Object.keys(STAND_TYPES)){
 const file='thumbs/'+key+'.jpg'
 if(fs.existsSync(file))thumbs[key]='data:image/jpeg;base64,'+fs.readFileSync(file).toString('base64')
}
const code=result.outputFiles[0].text.replaceAll('</script>', '<\\/script>')
const template=read('plan.html')
 .replace('/*DB*/',()=>JSON.stringify(db))
 .replace('/*THUMBS*/',()=>JSON.stringify(thumbs))
 .replace('/*CSS*/',()=>read('catalog.css'))
 .replace('<!--STUDIO-->',()=>read('catalog.html'))
 .replace('/*BUNDLE*/',()=> '/* '+read('../../node_modules/three/LICENSE')+' */\n'+code)
 .replace('/*APP*/',()=>read('app.js')
  .replace('/*CATALOG*/',()=>read('catalog.js'))
  .replace('/*LAYOUT*/',()=>JSON.stringify(JSON.stringify(layout)).replaceAll('<','\\u003c')))
fs.writeFileSync('Gradas-3D.html',template)
console.log(i+' circuitos, '+Object.keys(thumbs).length+' miniaturas')
