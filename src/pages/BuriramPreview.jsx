import { makePreview } from "./CircuitPreview.jsx";
import Scene, { Credit } from "../components/race3d/buriram/Buriram3D.jsx";
import * as course from "../components/race3d/buriram/course.js";
import * as demo from "../components/race3d/buriram/demo.js";

export default makePreview({
  name:"Buriram", subtitle:"Chang International Circuit", query:"buriram", aliases:["thailand"], course, demo, Scene, Credit,
  mapView:"405 -1430 1190 1010", mapRotation:"rotate(-90)",
});
