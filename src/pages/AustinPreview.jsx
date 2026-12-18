import { makePreview } from "./CircuitPreview.jsx";
import Scene, { Credit } from "../components/race3d/austin/Austin3D.jsx";
import * as course from "../components/race3d/austin/course.js";
import * as demo from "../components/race3d/austin/demo.js";

export default makePreview({
  name:"Austin", subtitle:"Circuit of the Americas · Texas", query:"austin",
  aliases:["americas","cota"], course, demo, Scene, Credit,
  mapView:"-340 710 2100 953", mapRotation:"rotate(54 700 920)", surfaceMaps:true,
});
