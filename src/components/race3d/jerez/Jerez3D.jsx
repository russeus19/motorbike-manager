import Circuit3D from "../common/Circuit3D.jsx";
export { ANGLES } from "../common/Circuit3D.jsx";
import { getLanguage } from "../../../i18n/index.js";
import { createCourse } from "./course.js";
import { addJerez } from "./venue.js";
import { createJerezDirector } from "./director.js";

const venue = { createCourse, addTrack: addJerez, createDirector: createJerezDirector };
const en = getLanguage() === "en";
export function Credit({style}) {
  return <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer"
    style={{font:"500 10px/1.25 system-ui",color:"#fff",textShadow:"0 1px 3px #000",...style}}>
    {en ? "Derived from" : "Obra derivada de"} MDT05 + PNOA-MA © IGN · CC BY 4.0 scne.es
  </a>;
}

export default function Jerez3D(props) {
  return <Circuit3D {...props} venue={venue} Credit={Credit}/>;
}
