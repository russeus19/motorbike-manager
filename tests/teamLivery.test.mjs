import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { CATEGORY_DATA } from "../src/data/categories.js";
import { teamDisplayName } from "../src/utils/teamNaming.js";

// Simular las listas de ficheros que Vite proporciona al módulo 3D.
globalThis.__TEAM_LOGO_FILES__ = [...readdirSync(new URL("../public/assets/teams/", import.meta.url)), "custom.png"];
globalThis.__SPONSOR_FILES__ = ["lenovo.webp", "netapp.webp"];
const { sponsorSheet } = await import("../src/components/race3d/sponsorSheet.js");
const { teamLogoFile } = await import("../src/components/race3d/sponsorArt.js");
delete globalThis.__TEAM_LOGO_FILES__;
delete globalThis.__SPONSOR_FILES__;

function canvas(t) {
  const images = [], ink = [], text = [];
  globalThis.Image = class {
    constructor() { images.push(this); this.width = this.height = 512; }
  };
  globalThis.document = { createElement: () => ({ getContext: () => ({
    clearRect() {}, save() {}, restore() {},
    drawImage(logo,...args) { if (args.length === 8) ink.push(logo.src); },
    fillText(name) { text.push(name); },
    getImageData(x,y,w,h) { return { data:new Uint8ClampedArray(w*h*4).fill(255) }; },
  }) }) };
  t.after(() => { delete globalThis.Image; delete globalThis.document; });
  return { images, ink, text };
}

test("Las repeticiones sin identificador recuperan el logo por categoría y nombre", () => {
  for (const [category, { teams }] of Object.entries(CATEGORY_DATA)) {
    for (const team of teams) {
      const file = teamLogoFile({ teamName:team.name }, category);
      assert.ok(file && file.startsWith(team.logoId+"."), team.name);
    }
  }
  const team = CATEGORY_DATA.motogp.teams[0];
  const name = teamDisplayName(team);
  assert.notEqual(name, team.name);
  assert.equal(teamLogoFile({teamName:name}, "motogp"), team.logoId+".webp");
  assert.equal(teamLogoFile({teamName:name}, "moto3"), undefined);
});

test("Sin patrocinadores se imprime un único logo de equipo por escudería", t => {
  const { images, ink } = canvas(t);
  const a = {teamName:"Equipo renombrado", teamLogoId:"custom", teamSponsors:[null,null]};
  const sheet = sponsorSheet([{info:a}, {info:{...a, teamSponsors:[]}},
    {info:{...a, teamLogoId:"aprilia_racing"}}], "motogp");
  assert.deepEqual(sheet.slots, [1,1,2]);
  const urls = ["/assets/teams/custom.png", "/assets/teams/aprilia_racing.webp"];
  assert.deepEqual(images.map(im=>im.src), urls);
  images.forEach(im=>im.onload());
  assert.deepEqual([...new Set(ink)], urls);
  sheet.map.dispose();
});

test("Un solo contrato, incluso secundario, impide que se añada el logo del equipo", t => {
  const { images, text } = canvas(t);
  const roster = [["Lenovo",null],[null,"NetApp"],["Lenovo","NetApp"],["Contrato sin imagen"]]
    .map(teamSponsors => ({info:{teamLogoId:"custom",teamName:"Otro",teamSponsors}}));
  const sheet = sponsorSheet(roster, "motogp");
  assert.deepEqual(images.map(im=>im.src), ["/assets/sponsors/lenovo.webp","/assets/sponsors/netapp.webp"]);
  assert.deepEqual(text, ["Lenovo","NetApp","Lenovo","NetApp","Contrato sin imagen"]);
  sheet.map.dispose();
  for (const image of images) assert.equal(image.onload, null);
});

test("Un logo ausente deja el nombre del equipo sin solicitar un archivo inexistente", t => {
  const { images, text } = canvas(t);
  const sheet = sponsorSheet([{info:{teamName:"Escudería",teamLogoId:"sin_archivo",teamSponsors:[]}}], "moto2");
  assert.deepEqual(text, ["Escudería"]);
  assert.equal(images.length,0);
  sheet.map.dispose();
});
