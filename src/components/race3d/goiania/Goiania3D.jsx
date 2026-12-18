import Circuit3D from "../common/Circuit3D.jsx";
export { ANGLES } from "../common/Circuit3D.jsx";
import { createCourse } from "./course.js";
import { loadSkies } from "./sky.js";
import { addGoiania } from "./venue.js";
import { createGoianiaDirector } from "./director.js";

const venue = { loadTextures: loadSkies, createCourse, addTrack: addGoiania, createDirector: createGoianiaDirector };
export function Credit({style}) {
  return <span style={{font:"500 10px/1.25 system-ui",color:"#fff",textShadow:"0 1px 3px #000",...style}}>
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
    {" · "}
    <a href="/credits/goiania.txt" target="_blank" rel="noreferrer">Copernicus y créditos</a>
  </span>;
}

export default function Goiania3D(props) {
  return <Circuit3D {...props} venue={venue} Credit={Credit}/>;
}
