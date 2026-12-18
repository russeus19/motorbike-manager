import { distanceCopy } from "./lettering.js";

// Instalaciones portátiles de dirección de carrera y televisión.
const steel=0x5b6c7d, zinc=0xb6c1ca, white=0xedece7;
export function floodlight({box,bar},h,bank){
  const pitch=h*.68;
  box(0,.61,0,.684,2.02,.68,0x8c9393);
  box(0,pitch/2,0,.21,pitch,.21,0x90999f,false);
  box(0,(h+pitch)/2,0,.157,h-pitch,.155,0xaab3b7,false);
  const wide=bank?3.7:1.55;
  box(0,h,0,wide,.125,.23,steel,false);
  for(let i=0;i<(bank?5:2);i++){
    const x=(i-(bank?2:.5))*.76;
    box(x,h+.23,0,.62,.53,.44,0x4f5f69,false);
    box(x,h+.18,.244,.548,.374,.071,0xf5edda,false);
  }
  if(bank){
    bar([0,h-1.26,0],[-1.42,h,0],.09,steel);
    bar([0,h-1.26,0],[1.42,h,0],.09,steel);
  }
}
export function booth({at,box,bar},crew,angle){
  for(const s of [-1,1]){
    for(const v of [-1.12,1.12])box(1.94*s,1.74,v,.101,3.8,.11,zinc);
    box(1.94*s,.46,0,.096,1.46,2.38,0x1e3d61);
    bar([s*1.94,1.2,-1.12],[s*1.94,2.97,1.12],.059,steel);
  }
  box(0,.46,1.14,3.88,1.45,.14,0x294060);
  box(0,3.58,0,4.77,.16,3.4,0x19314d);
  box(0,3.46,0,4.57,.14,3.14,zinc);
  box(0,1.98,-1.17,4.12,3.41,.135,white);
  box(0,.64,0,4.02,.17,2.5,steel);
  for(let j=0;j<2;j++)crew.add(...at(1.4*j-.8,.73,.41),angle,0xeb6820,true);
  box(-1.6,1.33,1.34,.228,1.12,.19,0xc41c15,false);
}
// Plataforma de televisión con escalera y cabina elevada.
export function tvTower({at,box,bar},crew,angle){
  const n=5,w=1.86,h=2.28,deck=n*h;
  for(const s of [-1,1]){
    for(const a of [-w,w]){
      box(a,deck*.5+.97,s*w,.104,deck+3.31,.104,steel);
      bar([a*1.72,-.3,s*w*1.72],[a,deck-.46,s*w],.096,zinc);
      box(a,.13,s*w,.51,.41,.51,steel);
    }
    for(let i=0;i<n;i++){
      const y=i*h;
      box(0,y+.34,s*w,2*w,.09,.085,steel);
      box(s*w,y+.34,0,.085,.09,2*w,steel);
      for(const a of [-w,w]){
        bar([a,y+.34,s*w],[-a,y+h+.32,s*w],.059,zinc);
        bar([s*w,y+.34,a],[s*w,y+h+.32,-a],.059,zinc);
      }
    }
    box(1.47,deck*.5,-1.16+.34*s,.064,deck,.064,steel,false);
    for(const y of [deck+.61,deck+1.13]){
      box(0,y,s*w,2*w,.064,.064,steel);
      box(w*s,y,0,.064,.064,2*w,steel);
    }
  }
  for(let i=0;i<35;i++)box(1.47,i*.32,-1.16,.067,.059,.68,steel,false);
  box(0,deck,0,4.08,.24,4.07,0x29354a);
  box(0,deck+2.6,0,4.71,.19,4.65,zinc);
  for(const [x,z] of [[-.61,.78],[.37,.68],[-.26,1.44]])bar([x,deck,z],[-.17,deck+1.48,1.08],.056,steel);
  box(-.17,deck+1.64,1.13,.53,.44,1.08,0x18202d);
  box(-.17,deck+1.65,1.77,.43,.39,.26,0x334363);
  crew.add(...at(-.12,deck+.12,.32),angle,0x334056);
}

export function brakingBoards(kit,sign,course,LENGTH,groups){
  const steel=0x6a7175,zinc=0xb4bdc4;
  for(const [m,s,distances] of groups){
    for(const distance of distances){
      const d=m-distance;
      const frame=kit.frame(course.world(d,s*(distance===50?10.2:10.72)),course.tangent(d/LENGTH));
      const {at,box}=frame;
      box(0,.377,0,.29,.84,1.36,0xcacdd0,false);
      // Chapa posterior acanalada con dos patas inclinadas, visible en TV.
      box(.158,.76,0,.053,.066,1.33,0x939fa1,false);
      box(.152,.1,0,.053,.062,1.33,0x97a3a2,false);
      for(const s of [-1,1]){
        box(.178,.41,.42*s,.065,.75,.054,steel,false);
        box(.37,.022,.42*s,.53,.058,.068,steel,false);
        frame.bar([.176,.58,s*.42],[.614,.047,s*.42],.053,zinc);
      }
      sign(at(-.179,.035,-.66),at(-.179,.035,.66),.761,
        "Referencia · "+distance,distanceCopy(distance),256,145);
    }
  }
}
