import { local } from "./axis.js";
import { addAssistance } from "../common/assistance.js";

export function assistance(scene,kit,course,crew){
  // Se conservan libres los caminos de salida y la calle central de servicio.
  const posts=[
    [734.43,896.37,-.344,1],[736.67,902.57,-.344,0],[741.15,914.97,-.344,1],
    [58.1,34.67,2.82,1],[69.8,53.42,-.01,0],[83.3,53.71,-.02,1],
    [538,70,1.4,1],[533.68,70,1.46,0],[321.12,286.54,-.17,0],[331,285.9,-.15,1],
  ];
  addAssistance(scene,kit,crew,posts,(u,v)=>{
    const [x,z]=local(u,v);
    return [x,course.ground(x,z)+(u>700?.029:-.172),z];
  });
}
