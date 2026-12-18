import Circuit3D from "../common/Circuit3D.jsx";
export { ANGLES } from "../common/Circuit3D.jsx";
import { createCourse } from "./course.js";
import { addBuriram } from "./venue.js";
import { createBuriramDirector } from "./director.js";

const venue = { createCourse, addTrack: addBuriram, createDirector: createBuriramDirector };
export function Credit({style}) {
  return <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer"
    style={{font:"500 10px/1.25 system-ui",color:"#fff",textShadow:"0 1px 3px #000",...style}}>
    © OpenStreetMap contributors · ODbL
  </a>;
}

export default function Buriram3D(props) {
  return <Circuit3D {...props} venue={venue} Credit={Credit}/>;
}
