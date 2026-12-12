import { useEffect, useState } from "react";
import { webpOf } from "../utils/imageSrc.js";

const NUMBER_BASE = "/assets/numbers";

/* Dorsal de un piloto, por orden: su diseño propio
   (public/assets/numbers/<id>.png) y, si no lo tiene, el dorsal común con
   la tipografía de WorldSSP, WorldSPB y WorldWCR (Industry Ultra Italic,
   public/assets/numbers/std/<número>.png): así lo tienen también los
   pilotos que genera el juego. De cada uno, primero la .webp y luego la
   original. Si no hay ninguno, `failed`: se pinta el número en texto. */
export function useNumberSrc(riderId, number) {
  const chain = [];
  if (riderId) chain.push(webpOf(`${NUMBER_BASE}/${riderId}.png`), `${NUMBER_BASE}/${riderId}.png`);
  if (Number.isInteger(number) && number >= 0 && number <= 99) chain.push(webpOf(`${NUMBER_BASE}/std/${number}.png`), `${NUMBER_BASE}/std/${number}.png`);
  const key = chain.join("|");
  const [i, setI] = useState(0);
  useEffect(() => { setI(0); }, [key]);
  return {
    src: chain[i] ?? null,
    failed: i >= chain.length,
    onError: () => setI((k) => k + 1),
  };
}
