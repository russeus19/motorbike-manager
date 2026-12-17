import { MOTOGP_TEAMS_DATA } from "../../../data/teamsMotoGP.js";
import { trackForCircuit } from "../../../data/circuitPaths/index.js";
import { buildRaceTimeline, buildTrackModel, raceStateAt, timeAtProgress } from "../../../utils/trackModel.js";
import { LENGTH, sample, simulationProgress, visualProgress, wrap } from "./course.js";

// Repetición circular de exhibición. Los datos de los pilotos vienen del
// juego. Las diferencias de tiempo son ilustrativas e idénticas entre vueltas.
export const track = trackForCircuit("Gran Premio de España — Circuito de Jerez");
export const model = buildTrackModel(track);
export const LAP = 100;
const lineup = [73,72,37,63,93,89,49,33,20,36,21,79,7,23,12,25,54,10,5,11,43,42];
const riders = MOTOGP_TEAMS_DATA.flatMap(team=>team.riders.map(r=>({
  id:r.photoId, name:r.name, number:r.number, photoId:r.photoId,
  teamName:team.name, teamColor:team.color, teamLogoId:team.logoId,
})));
export const field = riders.sort((a,b)=>lineup.indexOf(a.number)-lineup.indexOf(b.number))
  .map((r,i)=>({...r,gap:.131*i+.014*Math.sin(i*7)+.018*Math.floor(i/4)}));
const frames = Array.from({length:4},()=>({order:field,events:[]}));
const race = buildRaceTimeline(model,frames,3,LAP);
const riderMap = new Map(race.riders.map(r=>[r.id,r]));
const lapTime = (rider,f) => timeAtProgress(model,rider,LAP,1+f)-rider.T[1];

export function timeAtStation(d,id) {
  return lapTime(riderMap.get(id),simulationProgress(wrap(d/LENGTH)));
}

export function previewAt(seconds,id,solo) {
  const rider=riderMap.get(id);
  const state=raceStateAt(model,race,rider.T[1]+seconds);
  const row=state.rows.find(r=>r.id===id);
  // Al rodar solo, la cámara sigue la trazada libre de tráfico.
  const ref=solo?{...row,lateralM:sample(model.line,row.trackProgress)}:row;
  const f=wrap(ref.trackProgress);
  const speed=(visualProgress(f+.001)-visualProgress(f-.001))*LENGTH /
    (lapTime(rider,f+.001)-lapTime(rider,f-.001));
  return {rows:solo?[ref]:state.rows,leaderId:solo?id:state.order[0].id,
    position:state.order.findIndex(r=>r.id===id)+1,
    ref,d:visualProgress(f)*LENGTH,speed:Math.round(3.6*speed)};
}

// El modo Carrera usa el mismo componente de directo de la partida. Se conserva
// la pareja de equipo del piloto seleccionado y se generan tres vueltas de prueba.
export function exhibition(rider,isWet) {
  const swaps = [[],[3,7,10,16],[1,4,8,11,15,19],[0,2,5,9,13,16]];
  const order=[...field];
  const frames=swaps.map((changes,lap)=>{
    for(const i of changes)[order[i],order[i+1]]=[order[i+1],order[i]];
    return {
      events:[],
      order:order.map((r,i)=>({...r,gap:i && lap ? i*(.16+.056*lap)+.036*Math.sin(i*3.1+lap) : i*.04})),
    };
  });
  const teammate=field.find(r=>r.teamName===rider.teamName && r.id!==rider.id);
  return {circuitName: "Gran Premio de España — Circuito de Jerez",kind:"race",
    laps:3,lapSeconds:isWet?110:LAP,frames,isWet,playerRiderIds:[rider.id,...(teammate?[teammate.id]:[])]};
}
