/**
 * Real-world sponsor names, by category then team name, for whichever
 * contracts a team is assumed to already have when a new game starts —
 * as opposed to the fictional names (plus these same real ones, see
 * below) used for every future renewal offer generated during play.
 * Purely a lookup table: utils/sponsors.js#seedInitialSponsors reads
 * `main`/`secondary` here, and computes the actual payout itself
 * (estimateCurrentSponsorPayout) from that team's real, currently-
 * computed prestige and expectation — nothing here is a euro amount.
 *
 * Keyed by category first, not just by team name — several real teams
 * share the exact same name across categories (a satellite squad
 * fielding both a MotoGP and a Moto3 entry under the same banner, for
 * instance: "Red Bull KTM Tech3" and "Red Bull KTM Ajo" both do this).
 * A single flat name→sponsor table would silently let one category's
 * entry overwrite the other's.
 *
 * `null` means that slot has no real-world sponsor to seed — it starts
 * the game empty and gets filled the normal way, through a generated
 * offer at the next season-end transition, exactly like a sponsor that
 * left mid-season would be replaced.
 *
 * All 5 categories (MotoGP, Moto2, Moto3, WorldSBK, WorldSSP) are filled
 * in below. A team not listed here — or a category not listed at all —
 * simply falls through to that same normal empty-slot behavior.
 */
export const INITIAL_SPONSORS_BY_CATEGORY = {
  motogp: {
    "Aprilia Racing": { main: null, secondary: "Sterilgarda" },
    "BK8 Gresini Racing MotoGP": { main: "BK8", secondary: "Estrella Galicia" },
    "Ducati Lenovo Team": { main: "Lenovo", secondary: "NetApp" },
    "Pertamina Enduro VR46 Racing Team": { main: "Pertamina Enduro", secondary: "ebay" },
    "Trackhouse MotoGP Team": { main: { name: "Superfile", shortTerm: true }, secondary: null },
    "Red Bull KTM Factory Racing": { main: "Red Bull", secondary: null },
    "Red Bull KTM Tech3": { main: "Red Bull", secondary: null },
    "Honda HRC Castrol": { main: "Castrol", secondary: null },
    "Monster Energy Yamaha MotoGP": { main: "Monster Energy", secondary: "Eneos" },
    "Honda LCR": { main: null, secondary: "God55 Sports" },
    "Prima Pramac Yamaha MotoGP": { main: "Prima", secondary: "Pramac" },
  },

  moto2: {
    "Elf Marc VDS Racing Team": { main: "Elf", secondary: "Beta" },
    "CFMoto Inde Aspar Team": { main: "CFMoto", secondary: "Inde" },
    "Liqui Moly Dynavolt Intact GP": { main: "Liqui Moly", secondary: "Dynavolt" },
    "Blu Cru Pramac Yamaha Moto2": { main: "Blu Cru", secondary: "Pramac" },
    "Red Bull KTM Ajo": { main: "Red Bull", secondary: null },
    "Italjet Gresini Moto2": { main: "Italjet", secondary: null },
    "QJMotor – Pont Grup – MSi": { main: "Pont Grup", secondary: "MSi" },
    "Italtrans Racing Team": { main: "Italtrans", secondary: null },
    "OnlyFans American Racing Team": { main: "OnlyFans", secondary: null },
    "Sync Group SpeedRS Team": { main: "Sync Group", secondary: "HDR" },
    "Reds Racing": { main: "Fantic", secondary: "Pallex" },
    "Idemitsu Honda Team Asia": { main: "Idemitsu", secondary: null },
    "Momoven Idrofoglia RW Racing Team": { main: "Momoven Idrofoglia", secondary: null },
    "Klint Racing Team": { main: null, secondary: null },
  },

  moto3: {
    "Red Bull KTM Ajo": { main: "Red Bull", secondary: null },
    "Red Bull KTM Tech3": { main: "Red Bull", secondary: null },
    "CFMoto Gaviota Aspar Team": { main: "CFMoto", secondary: "Gaviota" },
    "Liqui Moly Dynavolt Intact GP": { main: "Liqui Moly", secondary: "Dynavolt" },
    "Leopard Racing": { main: null, secondary: "Vulcain" },
    "CIP Green Power": { main: "Green Power", secondary: null },
    "Code Motorsports": { main: "Code", secondary: null },
    "LevelUp – MTA": { main: "LevelUp", secondary: null },
    "Gryd – MLav Racing": { main: "Gryd", secondary: "Lazu" },
    "Honda Team Asia": { main: "Idemitsu", secondary: null },
    "Aeon Credit – MT Helmets – MSi": { main: "Aeon Credit", secondary: "MT Helmets" },
    "Rivacold Snipers Team": { main: "Rivacold", secondary: null },
    "Sic58 Squadra Corse": { main: null, secondary: null },
  },

  superbikes: {
    "Aruba.it Racing – Ducati": { main: "Aruba.it", secondary: "Lenovo" },
    "ROKiT BMW Motorrad WorldSBK Team": { main: "ROKiT", secondary: null },
    "Pata Maxus Yamaha": { main: "Pata", secondary: "Maxus" },
    "bimota by Kawasaki Racing Team": { main: null, secondary: "Oakley" },
    "Honda HRC": { main: null, secondary: null },
    "Barni Spark Racing Team": { main: "Spark", secondary: "Bardahl" },
    "ELF Marc VDS Racing Team": { main: "Elf", secondary: null },
    "Team Goeleven": { main: "Edisol", secondary: "Nils" },
    "Motoxracing WorldSBK Team": { main: "Soradis", secondary: "Tulipano" },
    "GYTR GRT Yamaha WorldSBK Team": { main: "GYTR", secondary: "Pata" },
    "MGM Optical Express Racing": { main: "MGM Optical", secondary: null },
    "Kawasaki WorldSBK Team": { main: null, secondary: null },
    "Motocorsa Racing": { main: null, secondary: null },
  },

  supersport: {
    "AS bLU cRU Racing Team": { main: "Blu Cru", secondary: null },
    "Orelac Racing Verdnatura": { main: "Verdnatura", secondary: null },
    "Zxmoto Factory Evan Bros Racing": { main: "Zxmoto Factory", secondary: null },
    "GMT94 Yamaha": { main: null, secondary: null },
    "Pata Yamaha Ten Kate Racing": { main: "Pata", secondary: null },
    "PTR Triumph Factory Racing": { main: "Givi", secondary: null },
    "Feel Racing WorldSSP Team": { main: null, secondary: null },
    "Kawasaki WorldSSP Team": { main: null, secondary: null },
    "WRP Racing": { main: null, secondary: null },
    "Ecosantagata Althea Racing Team": { main: "Ecosantagata", secondary: null },
    "EAB Racing Team": { main: null, secondary: null },
    "VFT Racing Yamaha": { main: null, secondary: "Menghi" },
    "D34G WorldSSP Racing Team": { main: "Biblion", secondary: "Organica" },
    "Compos Racing Team": { main: null, secondary: null },
    "Honda Racing WorldSSP Team": { main: null, secondary: null },
    "Motozoo by Madforce Dubai": { main: "Motozoo", secondary: null },
    "Cerba Yamaha Racing Team": { main: "Cerba", secondary: "Pont Grup" },
    "QJMotor Factory Racing": { main: null, secondary: null },
    "Flembbo by Racing Development": { main: null, secondary: null },
    "Motorsport Kofler": { main: null, secondary: "Isolith" },
    "Renzi Corse": { main: null, secondary: null },
  },
  // WorldSPB (Sportbike) — temporada inaugural 2026, sin histórico previo
  // del que partir. Solo estos 4 equipos tienen patrocinador principal
  // confirmado a día de hoy; el resto arranca sin patrocinador y lo
  // consigue jugando, como cualquier equipo nuevo.
  sportbike: {
    "Team Prodina Kawasaki XCI": { main: null, secondary: null },
    "Track & Trades Wixx Racing": { main: "Track & Trades", secondary: null },
    "MTM Kawasaki": { main: null, secondary: null },
    "Revo–M2": { main: null, secondary: null },
    "CM Triumph Factory Racing": { main: null, secondary: null },
    "Team BrCorse": { main: null, secondary: null },
    "PHR Performance Triumph": { main: null, secondary: null },
    "Deza–Box 77 Racing Team": { main: null, secondary: null },
    "VLR Racing Team Suzuki": { main: null, secondary: null },
    "Kove Racing Team 109": { main: null, secondary: null },
    "ProGP NitiRacing": { main: null, secondary: null },
    "ARCO Yamaha MotoR University Team": { main: "ARCO", secondary: null },
    "Panattoni BGR Smrz Racing": { main: "Panattoni", secondary: null },
    "Pons Motosport Italika Racing": { main: null, secondary: null },
    "MMR": { main: null, secondary: null },
    "Yamaha AD78 FIMLA by MS Racing": { main: null, secondary: null },
    "PATA AG Motorsport Italia": { main: "Pata", secondary: null },
    "Miguel Oliveira Team": { main: null, secondary: null },
  },
  // WorldWCR — la mayoría de equipos arranca sin patrocinador propio
  // confirmado (categoría pequeña, presupuestos modestos); solo estos
  // dos ya llevan el nombre del patrocinador en su propio nombre real.
  worldwcr: {
    "Monster Energy Crescent Yamaha": { main: "Monster Energy", secondary: null },
    "Pata AG Motorsport Italia": { main: "Pata AG", secondary: null },
    "YVS Sabadell Diva Racing": { main: "YVS Sabadell", secondary: null },
    "Terra & Vita GRT Yamaha WorldWCR": { main: "Terra & Vita", secondary: null },
  },
  // Moto3 Junior — solo los que llevan el patrocinador en su nombre real
  moto3junior: {
    "Team Monlau Motul": { main: "Motul", secondary: null },
    "Team Echovit Pasini Racing": { main: "Echovit", secondary: null },
    "American Talent Team – GRYD Racing": { main: "GRYD", secondary: null },
  },
  // Moto2 ECh — igual: los que llevan el patrocinador en el nombre
  moto2ech: {
    "Team Estrella Galicia 0,0": { main: "Estrella Galicia", secondary: null },
    "Top Surface Aspar Team": { main: "Top Surface", secondary: null },
    "Team Stylobike Yamaha Philippines": { main: "Stylobike", secondary: null },
  },
  // Stock ECh — los que llevan el patrocinador en el nombre
  stockech: {
    "GV Tamoil Racing": { main: "Tamoil", secondary: null },
    "Ravenol Motorsport by Planam": { main: "Ravenol", secondary: null },
    "Top Surface Aspar Team": { main: "Top Surface", secondary: null },
  },
  // R3 World Cup — los que llevan el patrocinador en el nombre
  r3cup: {
    "Panattoni BGR Smrz Racing": { main: "Panattoni", secondary: null },
    "APX Concept by Higidus2 Ecobrent": { main: "APX Concept", secondary: null },
  },
  // Moto4 EC — igual: los que llevan el patrocinador en el nombre
  moto4ec: {
    "Team Monlau Motul": { main: "Motul", secondary: null },
    "Team Echovit Pasini Racing": { main: "Echovit", secondary: null },
    "SIC - GRYD Racing": { main: "GRYD", secondary: null },
    "British Talent Team - GRYD Racing": { main: "GRYD", secondary: null },
    "GRYD Racing": { main: "GRYD", secondary: null },
  },
};
