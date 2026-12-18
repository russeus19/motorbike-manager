import { rubberLines } from "../common/rubber.js";
import { halfWidth } from "./course.js";

const braking=[[625,-1,200],[1150,-1,62],[1413,-1,92],[1962,1,79],[2578,1,69],[3225,-1,143]];
const drive=[[677,1,102],[883,1,170],[1200,1,102],[1583,1,106],[2004,-1,76],[2110,-1,93],
  [2625,-1,55],[2702,1,51],[2813,1,125],[3290,1,81],[3413,1,178]];

export function tyreMarks(scene,course,W,map){
  rubberLines(scene,course,W,map,halfWidth,braking,drive);
}
