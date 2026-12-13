// En el chasis compartido por las demás categorías el manillar está
// ligeramente más adelantado. Adaptar el guante sin mover el codo.
export function fitRacingSuit(geometry) {
  const { position } = geometry.attributes;
  const { parts } = geometry.userData;
  parts.forEach(({name,start},j) => {
    if (name !== "forearm") return;
    const end = parts[j+1]?.start ?? position.count;
    for (let i=start;i<end;i++) {
      const x = position.getX(i);
      const u = Math.min(1,Math.max(0,(x-.13)/.16));
      position.setXY(i,x+.009*u,position.getY(i)-.004*u);
    }
  });
}
