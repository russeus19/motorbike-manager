import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { helmetDesign } from "../src/components/race3d/jerez/helmetDesigns.js";

const source = readFileSync(new URL("../src/components/race3d/jerez/helmetDesigns.js", import.meta.url), "utf8");
const styles = new Set([...source.matchAll(/^  (\w+)\(c, /gm)].map((m) => m[1]));

test("cada diseño de casco usa un estilo que existe y cuatro colores", () => {
  for (const [, name] of source.matchAll(/^  "([^"]+)": \[/gm)) {
    const d = helmetDesign({ name });
    assert.ok(d, name);
    assert.ok(styles.has(d.style), `${name}: ${d.style}`);
    assert.equal(d.colors.length, 4, name);
    for (const c of d.colors) assert.match(c, /^#[0-9a-f]{6}$/i, name);
  }
});

test("el nombre se reconoce sin acentos y con las variantes del juego", () => {
  assert.equal(helmetDesign({ name: "Alex Marquez" })?.name, "Álex Márquez");
  assert.equal(helmetDesign({ name: "Toprak Razgatlioglu" })?.name, "Toprak Razgatlıoğlu");
  assert.equal(helmetDesign({ name: "Mario Aji" })?.name, "Mario Suryo Aji");
  assert.equal(helmetDesign({ name: "Piloto Inventado" }), null);
});
