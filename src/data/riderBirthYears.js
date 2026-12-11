/**
 * Año de nacimiento de cada piloto real del juego. La edad se calcula
 * siempre a partir de él: edad = año de la temporada − año de nacimiento
 * (la que cumple ese año), así que no puede desviarse por mucho que se
 * cambie de equipo, de categoría o se cargue una partida.
 *
 * Fuentes (fecha de nacimiento oficial siempre que la hay):
 *  - Moto4 EC, Moto2 ECh, Stock ECh y Moto3 Junior: fichas de fimmotojunior.com.
 *  - R3 World Cup: fichas de inscripción de worldsbk.com.
 *  - WorldSBK, WorldSSP, WorldSPB y WorldWCR: listas biográficas de inscritos
 *    de WorldSBK (resources.worldsbk.com), 2024-2026.
 *  - MotoGP, Moto2 y Moto3: motogp.com, motorsport.com y motorsport-magazin.com.
 *  - Sueltos: crash.net, Wikipedia, thesportsdb.com, motoplanete.com.
 *  - "edad publicada": solo hay una edad con fecha en una noticia; el año puede ser ±1.
 *  - "SIN VERIFICAR": no se ha encontrado fecha; se mantiene la edad de los datos.
 *
 * Clave: nombre normalizado (sin tildes, en minúsculas), como realCareers.js.
 */
export const RIDER_BIRTH_YEARS = {
  // MotoGP
  "marc marquez": 1993, // Marc Márquez · motorsport.com 2026
  "francesco bagnaia": 1997, // Francesco Bagnaia · motorsport.com 2026
  "alex marquez": 1996, // Álex Márquez · motorsport.com 2026
  "fermin aldeguer": 2005, // Fermín Aldeguer · motorsport.com 2026
  "fabio di giannantonio": 1998, // Fabio Di Giannantonio · motorsport.com 2026
  "franco morbidelli": 1994, // Franco Morbidelli · motorsport.com 2026
  "jorge martin": 1998, // Jorge Martín · motorsport.com 2026
  "marco bezzecchi": 1998, // Marco Bezzecchi · motorsport.com 2026
  "raul fernandez": 2000, // Raúl Fernández · motorsport.com 2026
  "ai ogura": 2001, // Ai Ogura · motorsport.com 2026
  "fabio quartararo": 1999, // Fabio Quartararo · motorsport.com 2026
  "alex rins": 1995, // Álex Rins · motorsport.com 2026
  "toprak razgatlıoglu": 1996, // Toprak Razgatlıoğlu · motorsport.com 2026
  "jack miller": 1995, // Jack Miller · motorsport.com 2026
  "pedro acosta": 2004, // Pedro Acosta · motorsport.com 2026
  "brad binder": 1995, // Brad Binder · motorsport.com 2026
  "maverick vinales": 1995, // Maverick Viñales · motorsport.com 2026
  "enea bastianini": 1997, // Enea Bastianini · motorsport.com 2026
  "joan mir": 1997, // Joan Mir · motorsport.com 2026
  "luca marini": 1997, // Luca Marini · motorsport.com 2026
  "johann zarco": 1990, // Johann Zarco · motorsport.com 2026
  "diogo moreira": 2004, // Diogo Moreira · motorsport-magazin.com
  // Moto2
  "izan guevara": 2004, // Izan Guevara · motorsport-magazin.com
  "alberto ferrandez": 2007, // Alberto Ferrández · motorsport-magazin.com
  "aron canet": 1999, // Arón Canet · motorsport.com
  "deniz oncu": 2003, // Deniz Öncü · motorsport.com
  "celestino vietti": 2001, // Celestino Vietti · motorsport.com
  "luca lunetta": 2006, // Luca Lunetta · motorsport-magazin.com
  "jorge navarro": 1996, // Jorge Navarro · motorsport.com
  "alex escrig": 2004, // Álex Escrig · motorsport.com
  "david alonso": 2006, // David Alonso · motorsport.com
  "daniel holgado": 2005, // Daniel Holgado · motorsport.com
  "mario aji": 2004, // Mario Aji · motorsport.com
  "taiyo furusato": 2005, // Taiyo Furusato · motorsport-magazin.com
  "sergio garcia": 2003, // Sergio García · motorsport.com
  "alonso lopez": 2001, // Alonso López · motorsport.com
  "daniel munoz": 2006, // Daniel Muñoz · motorsport-magazin.com
  "adrian huertas": 2003, // Adrián Huertas · motorsport.com
  "manuel gonzalez": 2002, // Manuel González · motorsport-magazin.com
  "senna agius": 2005, // Senna Agius · motorsport-magazin.com
  "filip salac": 2001, // Filip Salač · motorsport.com
  "joe roberts": 1997, // Joe Roberts · motorsport.com
  "ivan ortola": 2004, // Iván Ortolá · motorsport-magazin.com
  "angel piqueras": 2006, // Ángel Piqueras · motorsport-magazin.com
  "collin veijer": 2005, // Collin Veijer · motorsport-magazin.com
  "jose antonio rueda": 2005, // José Antonio Rueda · motorsport-magazin.com
  "barry baltus": 2004, // Barry Baltus · motorsport.com
  "tony arbolino": 2000, // Tony Arbolino · motorsport.com
  "ayumu sasaki": 2000, // Ayumu Sasaki · motorsport.com
  "zonta van den goorbergh": 2005, // Zonta van den Goorbergh · motorsport.com
  // Moto3
  "brian uriarte": 2008, // Brian Uriarte · motorsport.com 2026
  "alvaro carpe": 2007, // Álvaro Carpe · motogp.com
  "valentin perrone": 2007, // Valentín Perrone · motogp.com
  "rico salmela": 2008, // Rico Salmela · motorsport.com 2026
  "maximo quiles": 2008, // Máximo Quiles · motogp.com
  "marco morelli": 2007, // Marco Morelli · motogp.com
  "david almansa": 2006, // David Almansa · motogp.com
  "david munoz": 2006, // David Muñoz · motogp.com
  "adrian fernandez": 2004, // Adrián Fernández · motorsport.com 2026
  "guido pini": 2008, // Guido Pini · motogp.com
  "adrian cruces": 2006, // Adrián Cruces · motogp.com
  "scott ogden": 2003, // Scott Ogden · motorsport.com 2026
  "cormac buchanan": 2006, // Cormac Buchanan · motogp.com
  "ruche moodley": 2006, // Ruché Moodley · motogp.com
  "joel esteban": 2005, // Joel Esteban · motogp.com
  "matteo bertelle": 2004, // Matteo Bertelle · motogp.com
  "joel kelso": 2003, // Joel Kelso · motorsport.com 2026
  "eddie o'shea": 2006, // Eddie O'Shea · motogp.com
  "veda pratama": 2008, // Veda Pratama · motogp.com
  "zen mitani": 2007, // Zen Mitani · motogp.com
  "ryusei yamanaka": 2001, // Ryusei Yamanaka · motorsport.com 2026
  "hakim danish": 2007, // Hakim Danish · motorsport.com 2026
  "nicola carraro": 2002, // Nicola Carraro · motogp.com
  "jesus rios": 2007, // Jesús Ríos · motogp.com
  "leo rammerstorfer": 2004, // Leo Rammerstorfer · motogp.com
  "casey o'gorman": 2007, // Casey O'Gorman · motorsport.com 2026
  // WorldSBK
  "iker lecuona": 2000, // Iker Lecuona · motorsport.com 2026
  "nicolo bulega": 1999, // Nicolò Bulega · motorsport.com 2026
  "danilo petrucci": 1990, // Danilo Petrucci · motorsport.com 2026
  "miguel oliveira": 1995, // Miguel Oliveira · motorsport.com 2026
  "andrea locatelli": 1996, // Andrea Locatelli · motorsport.com 2026
  "xavi vierge": 1997, // Xavi Vierge · motorsport.com 2026
  "alex lowes": 1990, // Alex Lowes · motorsport.com 2026
  "axel bassani": 1999, // Axel Bassani · motorsport.com 2026
  "somkiat chantra": 1998, // Somkiat Chantra · motorsport.com 2026
  "jake dixon": 1996, // Jake Dixon · motorsport.com 2026
  "yari montella": 2000, // Yari Montella · motorsport.com 2026
  "alvaro bautista": 1984, // Álvaro Bautista · motorsport.com 2026
  "sam lowes": 1990, // Sam Lowes · motorsport.com 2026
  "lorenzo baldassarri": 1996, // Lorenzo Baldassarri · motorsport.com 2026
  "mattia rato": 2005, // Mattia Rato · crash.net / motogp.com / Wikipedia
  "bahattin sofuoglu": 2003, // Bahattin Sofuoğlu · crash.net / motogp.com / Wikipedia
  "stefano manzi": 1999, // Stefano Manzi · motorsport.com 2026
  "remy gardner": 1998, // Remy Gardner · motorsport.com 2026
  "thomas bridewell": 1988, // Thomas Bridewell · WorldSBK, lista biográfica de inscritos 2026
  "tarran mackenzie": 1995, // Tarran Mackenzie · WorldSBK, lista biográfica de inscritos 2026
  "garrett gerloff": 1995, // Garrett Gerloff · motorsport.com 2026
  "alberto surra": 2004, // Alberto Surra · crash.net / motogp.com / Wikipedia
  "ryan vickers": 1999, // Ryan Vickers · crash.net / motogp.com / Wikipedia
  "hannes soomer": 1998, // Hannes Soomer · crash.net / motogp.com / Wikipedia
  "michael van der mark": 1992, // Michael van der Mark · WorldSBK, lista biográfica de inscritos
  "jonathan rea": 1987, // Jonathan Rea · WorldSBK, lista biográfica de inscritos 2026
  // WorldSSP
  "albert arenas": 1996, // Albert Arenas · motorsport.com
  "aldi satya mahendra": 2006, // Aldi Satya Mahendra · crash.net / motogp.com / Wikipedia
  "jaume masia": 2000, // Jaume Masià · motorsport.com
  "joshua whatley": 2005, // Joshua Whatley · crash.net / motogp.com / Wikipedia
  "valentin debise": 1992, // Valentin Debise · crash.net / motogp.com / Wikipedia
  "federico caricasulo": 1996, // Federico Caricasulo · WorldSBK, lista biográfica de inscritos 2026
  "roberto garcia": 2006, // Roberto García · crash.net / motogp.com / Wikipedia
  "lucas mahias": 1989, // Lucas Mahias · motoplanete.com / thesportsdb.com
  "can oncu": 2003, // Can Öncü · WorldSBK, lista biográfica de inscritos 2026
  "yuki okamoto": 1999, // Yuki Okamoto · crash.net / motogp.com / Wikipedia
  "oli bayliss": 2003, // Oli Bayliss · WorldSBK, lista biográfica de inscritos 2026
  "tom booth-amos": 1996, // Tom Booth-Amos · WorldSBK, lista biográfica de inscritos 2026
  "philipp ottl": 1996, // Philipp Öttl · WorldSBK, lista biográfica de inscritos 2026
  "jeremy alcoba": 2001, // Jeremy Alcoba · WorldSBK, lista biográfica de inscritos 2026
  "dominique aegerter": 1990, // Dominique Aegerter · WorldSBK, lista biográfica de inscritos 2026
  "matteo ferrari": 1997, // Matteo Ferrari · motorsport-magazin.com
  "borja jimenez": 2007, // Borja Jiménez · WorldSBK, lista biográfica de inscritos 2026
  "alessandro zaccone": 1999, // Alessandro Zaccone · WorldSBK, lista biográfica de inscritos 2026
  "leonardo taccini": 2002, // Leonardo Taccini · WorldSBK, lista de inscritos con fecha de nacimiento
  "simon jespersen": 2001, // Simon Jespersen · motoplanete.com / thesportsdb.com
  "filippo farioli": 2005, // Filippo Farioli · crash.net / motogp.com / Wikipedia
  "mattia casadei": 1999, // Mattia Casadei · crash.net / motogp.com / Wikipedia
  "oliver konig": 2002, // Oliver König · WorldSBK, lista biográfica de inscritos 2026
  "ondrej vostatek": 2004, // Ondřej Vostatek · WorldSBK, lista de inscritos con fecha de nacimiento
  "ana carrasco": 1997, // Ana Carrasco · WorldSBK, lista biográfica de inscritos 2026
  "corentin perolari": 1998, // Corentin Perolari · motogp.com / thesportsdb.com
  "andrea giombini": 2004, // Andrea Giombini · motogp.com / thesportsdb.com
  "xavier cardelus": 1998, // Xavier Cardelús · motogp.com / thesportsdb.com
  "marcos ramirez": 1997, // Marcos Ramírez · motorsport.com
  "raffaele de rosa": 1987, // Raffaele De Rosa · WorldSBK, lista biográfica de inscritos 2026
  "jacopo cretaro": 2000, // Jacopo Cretaro · WorldSBK, lista biográfica de inscritos 2026
  "andreas kofler": 2004, // Andreas Kofler · WorldSBK, lista biográfica de inscritos 2026
  "riccardo rossi": 2002, // Riccardo Rossi · motogp.com / thesportsdb.com
  "hector garzo": 1998, // Héctor Garzó · motorsport-magazin.com
  // WorldSPB
  "david salvador": 2003, // David Salvador · WorldSBK, lista biográfica de inscritos
  "antonio torres": 2007, // Antonio Torres · WorldSBK, lista biográfica de inscritos
  "jeffrey buis": 2001, // Jeffrey Buis · WorldSBK, lista biográfica de inscritos
  "ferre fleerackers": 2007, // Ferre Fleerackers · edad publicada: 16 años en julio de 2023 (euromoto.racing)
  "xavier artigas": 2003, // Xavier Artigas · WorldSBK, lista de inscritos con fecha de nacimiento
  "loris veneman": 2006, // Loris Veneman · WorldSBK, lista biográfica de inscritos
  "matteo vannucci": 2003, // Matteo Vannucci · WorldSBK, lista biográfica de inscritos
  "mattia sorrenti": 2008, // Mattia Sorrenti · SIN VERIFICAR (edad de los datos)
  "bruno ieraci": 2000, // Bruno Ieraci · WorldSBK, lista biográfica de inscritos
  "elia bartolini": 2003, // Elia Bartolini · WorldSBK, lista biográfica de inscritos
  "carter thompson": 2007, // Carter Thompson · WorldSBK, lista biográfica de inscritos
  "marco gaggi": 2003, // Marco Gaggi · WorldSBK, lista biográfica de inscritos
  "harrison dessoy": 2006, // Harrison Dessoy · edad publicada: 19 años en julio de 2026 (fletcherssolicitors.co.uk)
  "fenton seabright": 2002, // Fenton Seabright · WorldSBK, lista biográfica de inscritos
  "alvaro fuertes": 2008, // Álvaro Fuertes · SIN VERIFICAR (edad de los datos)
  "jose osuna": 2007, // José Osuna · WorldSBK, lista biográfica de inscritos
  "kas beekmans": 2004, // Kas Beekmans · Suzuki
  "filippo bianchi": 2008, // Filippo Bianchi · SIN VERIFICAR (edad de los datos)
  "benat fernandez": 2007, // Beñat Fernández · WorldSBK, lista biográfica de inscritos
  "phillip tonn": 2005, // Phillip Tonn · WorldSBK, lista biográfica de inscritos
  "felix mulya": 2007, // Felix Mulya · WorldSBK, lista biográfica de inscritos
  "arai agaska": 2008, // Arai Agaska · WorldSBK, lista biográfica de inscritos
  "alessandro di persio": 2006, // Alessandro Di Persio · SIN VERIFICAR (edad de los datos)
  "gonzalo sanchez": 2008, // Gonzalo Sánchez · WorldSBK, lista biográfica de inscritos
  "mirko gennai": 2003, // Mirko Gennai · WorldSBK, lista biográfica de inscritos
  "troy sovicka": 2008, // Troy Sovička · WorldSBK, lista biográfica de inscritos
  "juan risueno": 2007, // Juan Risueño · WorldSBK, lista biográfica de inscritos
  "julian correa": 2008, // Julian Correa · edad publicada: 13 años en 2022 y 16 en mayo de 2025 (Roadracing World)
  "thomas benetti": 2007, // Thomas Benetti · SIN VERIFICAR (edad de los datos)
  "ioannis peristeras": 2006, // Ioannis Peristeras · SIN VERIFICAR (edad de los datos)
  "gabin cazard": 2008, // Gabin Cazard · SIN VERIFICAR (edad de los datos)
  "humberto maier": 2005, // Humberto Maier · WorldSBK, lista biográfica de inscritos
  "taiyo aksu": 2009, // Taiyo Aksu · SIN VERIFICAR (edad de los datos)
  "diego poncet": 2008, // Diego Poncet · SIN VERIFICAR (edad de los datos)
  "tomas alonso": 2002, // Tomás Alonso · WorldSBK, lista biográfica de inscritos
  "carl harris": 2009, // Carl Harris · SIN VERIFICAR (edad de los datos)
  // WorldWCR
  "beatriz neila": 2002, // Beatriz Neila · WorldSBK, lista biográfica de inscritos
  "chloe jones": 2003, // Chloe Jones · WorldSBK, lista biográfica de inscritos
  "maria herrera": 1996, // María Herrera · WorldSBK, lista biográfica de inscritos 2026
  "natalia rivera": 2006, // Natalia Rivera · WorldSBK, lista biográfica de inscritos
  "paola ramos": 2007, // Paola Ramos · WorldSBK, lista biográfica de inscritos
  "roberta ponziani": 1996, // Roberta Ponziani · WorldSBK, lista biográfica de inscritos
  "lucie boudesseul": 2003, // Lucie Boudesseul · WorldSBK, lista biográfica de inscritos
  "yvonne cerpa": 2007, // Yvonne Cerpa · WorldSBK, lista biográfica de inscritos
  "astrid madrigal": 2000, // Astrid Madrigal · WorldSBK, lista biográfica de inscritos
  "isis carreno": 1999, // Isis Carreno · WorldSBK, lista biográfica de inscritos
  "pakita ruiz": 1997, // Pakita Ruiz · WorldSBK, lista biográfica de inscritos
  "sara sanchez": 1997, // Sara Sánchez · WorldSBK, lista biográfica de inscritos
  "arianna barale": 2007, // Arianna Barale · WorldSBK, lista biográfica de inscritos
  "adela ourednickova": 2005, // Adéla Ouředníčková · WorldSBK, lista biográfica de inscritos
  "denise dal zotto": 2004, // Denise Dal Zotto · WorldSBK, lista biográfica de inscritos
  "martina guarino": 2002, // Martina Guarino · WorldSBK, lista biográfica de inscritos
  "katie hand": 2005, // Katie Hand · WorldSBK, lista biográfica de inscritos
  "patrycja sowa": 2006, // Patrycja Sowa · WorldSBK, lista biográfica de inscritos
  "lucy michel": 2004, // Lucy Michel · WorldSBK, lista biográfica de inscritos
  "mallory dobbs": 1994, // Mallory Dobbs · WorldSBK, lista biográfica de inscritos
  "muklada sarapuech": 1993, // Muklada Sarapuech · WorldSBK, lista biográfica de inscritos
  "karolina danak": 2008, // Karolina Danak · WorldSBK, lista biográfica de inscritos
  "emily bondi": 2001, // Emily Bondi · WorldSBK, lista biográfica de inscritos
  "line vieillard": 2001, // Line Vieillard · WorldSBK, lista biográfica de inscritos
  "tayla relph": 1997, // Tayla Relph · WorldSBK, lista biográfica de inscritos
  "avalon lewis": 1992, // Avalon Lewis · WorldSBK, lista biográfica de inscritos
  "birgit scheffer": 1996, // Birgit Scheffer · WorldSBK, lista biográfica de inscritos
  "justine pedemonte": 2007, // Justine Pedemonte · SIN VERIFICAR (edad de los datos)
  "billee fuller": 2003, // Billee Fuller · motoplanete.com (20-09-2003)
  "julie ritaine": 2000, // Julie Ritaine · SIN VERIFICAR (edad de los datos)
  "josephine bruno": 2008, // Josephine Bruno · SIN VERIFICAR (edad de los datos)
  "gabrielly lewis": 2003, // Gabrielly Lewis · SIN VERIFICAR (edad de los datos)
  // Moto2 ECh
  "milan pawelec": 2007, // Milan Pawelec · Moto2ECH xlsx
  "jonathan nahlous": 2006, // Jonathan Nahlous · Moto2ECH xlsx
  "owen van trigt": 2008, // Owen van Trigt · Moto2ECH xlsx
  "unai orradre": 2004, // Unai Orradre · Moto2ECH xlsx
  "alessandro morosi": 2004, // Alessandro Morosi · Moto2ECH xlsx
  "enej krsevan": 2006, // Enej Krševan · Moto2ECH xlsx
  "declan van rosmalen": 2005, // Declan van Rosmalen · Moto2ECH xlsx
  "francesco mongiardo": 2004, // Francesco Mongiardo · Moto2ECH xlsx
  "juan pablo uriostegui": 2000, // Juan Pablo Uriostegui · Moto2ECH xlsx
  "dennis foggia": 2001, // Dennis Foggia · Moto2ECH xlsx
  "jacob roulstone": 2005, // Jacob Roulstone · Moto2ECH xlsx
  "harrison voight": 2006, // Harrison Voight · Moto2ECH xlsx
  "maxwell toth": 2005, // Maxwell Toth · Moto2ECH xlsx
  "eric fernandez": 2006, // Eric Fernández · Moto2ECH xlsx
  "marco tapia": 2007, // Marco Tapia · Moto2ECH xlsx
  "facundo llambias": 2004, // Facundo Llambías · Moto2ECH xlsx
  "javier palomera": 2008, // Javier Palomera · Moto2ECH xlsx
  "david real": 2006, // David Real · Moto2ECH xlsx
  "marcos ludena": 2008, // Marcos Ludeña · StockECH xlsx
  "iker garcia": 2004, // Iker García · Moto2ECH xlsx
  "rossi moor": 2007, // Rossi Moor · Moto2ECH xlsx
  "pier francesco venturini": 2009, // Pier Francesco Venturini · Moto2ECH xlsx
  "ruben romero": 2007, // Rubén Romero · Moto2ECH xlsx
  "amanuel brinton": 2008, // Amanuel Brinton · Moto2ECH xlsx
  "demis mihaila": 2008, // Demis Mihaila · Moto2ECH xlsx
  "marcos uriarte": 2004, // Marcos Uriarte · Moto2ECH xlsx
  "jona eisenkolb": 2007, // Jona Eisenkolb · Moto2ECH xlsx
  "javier del olmo": 2004, // Javier del Olmo · WorldSBK, lista de inscritos con fecha de nacimiento
  "stefano nepa": 2001, // Stefano Nepa · Moto2ECH xlsx
  "johan gimbert": 2005, // Johan Gimbert · Moto2ECH xlsx
  "joan santos": 2005, // Joan Santos · Moto2ECH xlsx
  "pedro romero": 2000, // Pedro Romero · Moto2ECH xlsx
  "maxximus vikingaskold": 2008, // Maxximus Vikingasköld · Moto2ECH xlsx
  "mattia pasini": 1985, // Mattia Pasini · Moto2ECH xlsx
  // Stock ECh
  "lorenzo fellon": 2004, // Lorenzo Fellon · StockECH xlsx
  "yeray ruiz": 2003, // Yeray Ruiz · StockECH xlsx
  "juanes rivera": 2006, // Juanes Rivera · StockECH xlsx
  "gabriele giannini": 2002, // Gabriele Giannini · StockECH xlsx
  "jacobo hinojosa": 2010, // Jacobo Hinojosa · StockECH xlsx
  "filippo fuligni": 1999, // Filippo Fuligni · StockECH xlsx
  "emanuele andrenacci": 2008, // Emanuele Andrenacci · StockECH xlsx
  "blai trias": 2006, // Blai Trias · StockECH xlsx
  "jordi losada": 2006, // Jordi Losada · StockECH xlsx
  "alfonso linares": 2005, // Alfonso Linares · StockECH xlsx
  "filippo orlandi": 2010, // Filippo Orlandi · StockECH xlsx
  "roberto blazquez": 2009, // Roberto Blázquez · StockECH xlsx
  "alberto garcia": 2008, // Alberto García · StockECH xlsx
  "miguel bernal": 2010, // Miguel Bernal · StockECH xlsx
  "david jimenez": 2008, // David Jiménez · StockECH xlsx
  "cristian lolli": 2006, // Cristian Lolli · StockECH xlsx
  "mitja borgelt": 2009, // Mitja Borgelt · StockECH xlsx
  "felix kauertz": 2001, // Felix Kauertz · StockECH xlsx
  "bence kecskes": 2006, // Bence Kecskés · StockECH xlsx
  "diego de ponte": 2009, // Diego De Ponte · StockECH xlsx
  "tymur kostin": 2007, // Tymur Kostin · StockECH xlsx
  "goncalo capote": 2006, // Gonçalo Capote · StockECH xlsx
  "kotaro uchiumi": 2005, // Kotaro Uchiumi · StockECH xlsx
  "alvaro diaz": 2003, // Álvaro Díaz · StockECH xlsx
  "isaac rosa": 2001, // Isaac Rosa · StockECH xlsx
  "lorenzo pontillo": 2008, // Lorenzo Pontillo · StockECH xlsx
  "daniel lanuza": 2003, // Daniel Lanuza · StockECH xlsx
  "sarthak chavan": 2006, // Sarthak Chavan · StockECH xlsx
  "matthias rostagni": 2007, // Matthias Rostagni · StockECH xlsx
  "mateusz molik": 2006, // Mateusz Molik · StockECH xlsx
  "bartosz bambecki": 2009, // Bartosz Bambecki · StockECH xlsx
  "adrian torrelo": 2009, // Adrián Torrelo · StockECH xlsx
  "vasilis panteleakis": 2007, // Vasilis Panteleakis · StockECH xlsx
  "cristian d'arliano": 2006, // Cristian D'Arliano · StockECH xlsx
  "ola granshagen": 2007, // Ola Granshagen · StockECH xlsx
  "fran ruiz": 2005, // Fran Ruiz · StockECH xlsx
  "juan pablo telo": 2010, // Juan Pablo Telo · StockECH xlsx
  "ricardo rodriguez": 2008, // Ricardo Rodriguez · StockECH xlsx
  "luis miguel lopez": 2010, // Luis Miguel López · StockECH xlsx
  "giacomo baratti": 2008, // Giacomo Baratti · StockECH xlsx
  // Moto3 Junior
  "yaroslav karpushin": 2009, // Yaroslav Karpushin · Moto3 Junior
  "giulio pugliese": 2008, // Giulio Pugliese · Moto3 Junior
  "carlos cano": 2010, // Carlos Cano · Moto3 Junior
  "kiandra ramadhipa": 2009, // Kiandra Ramadhipa · Moto3 Junior
  "kiattisak singhapong": 2005, // Kiattisak Singhapong · Moto3 Junior
  "travis borg": 2009, // Travis Borg · Moto3 Junior
  "marianos nikolis": 2007, // Marianos Nikolis · Moto3 Junior
  "kerman tinez": 2009, // Kerman Tinez · Moto3 Junior
  "david gonzalez": 2008, // David González · Moto3 Junior
  "fernando bujosa": 2009, // Fernando Bujosa · Moto3 Junior
  "mathias tamburini": 2010, // Mathias Tamburini · Moto4EC xlsx
  "ryota ogiwara": 2008, // Ryota Ogiwara · Moto3 Junior
  "guillem planques": 2007, // Guillem Planques · Moto3 Junior
  "fabio pilato": 2009, // Fabio Pilato · Moto3 Junior
  "leonardo zanni": 2008, // Leonardo Zanni · Moto3 Junior
  "tibor varga": 2007, // Tibor Varga · Moto3 Junior
  "matteo gabarrini": 2009, // Matteo Gabarrini · Moto3 Junior
  "henri mignot": 2008, // Henri Mignot · Moto3 Junior
  "david da costa": 2008, // David Da Costa · Moto3 Junior
  "sullivan mounsey": 2007, // Sullivan Mounsey · Moto3 Junior
  "enzo bellon": 2009, // Enzo Bellon · Moto3 Junior
  "kgopotso mononyane": 2007, // Kgopotso Mononyane · Moto3 Junior
  "seiryu ikegami": 2008, // Seiryu Ikegami · Moto3 Junior
  "evan belford": 2007, // Evan Belford · Moto3 Junior
  "kristian daniel jr.": 2009, // Kristian Daniel Jr. · Moto3 Junior
  "filip surowiak": 2008, // Filip Surowiak · Moto3 Junior
  "alex longarela": 2009, // Álex Longarela · Moto3 Junior
  "eduardo gutierrez": 2008, // Eduardo Gutiérrez · Moto3 Junior
  "leonardo abruzzo": 2007, // Leonardo Abruzzo · Moto3 Junior
  "gonzalo perez": 2008, // Gonzalo Pérez · Moto3 Junior
  "erik michielon": 2008, // Erik Michielon · Moto3 Junior
  "remy sanjuan": 2007, // Rémy Sanjuan · Moto3 Junior
  "levi russo": 2008, // Levi Russo · Moto3 Junior
  "edoardo bertola": 2007, // Edoardo Bertola · Moto3 Junior
  "loris schonrock": 2005, // Loris Schönrock · Moto3 Junior
  "alberto enriquez": 2010, // Alberto Enríquez · Moto3 Junior
  "johnny garness": 2008, // Johnny Garness · Moto3 Junior
  "pablo olivares": 2008, // Pablo Olivares · Moto3 Junior
  // Moto4 EC
  "lorenzo pritelli": 2010, // Lorenzo Pritelli · Moto4EC xlsx
  "leonardo casadei": 2011, // Leonardo Casadei · Moto4EC xlsx
  "cristian borrelli": 2010, // Cristian Borrelli · Moto4EC xlsx
  "alvaro lucas": 2010, // Álvaro Lucas · Moto4EC xlsx
  "enzo zaragoza": 2012, // Enzo Zaragoza · Moto4EC xlsx
  "mateo marulanda": 2010, // Mateo Marulanda · Moto4EC xlsx
  "mikey lou sanchez": 2010, // Mikey Lou Sanchez · Moto4EC xlsx
  "leonardo pierluigi martinazzi": 2010, // Leonardo Pierluigi Martinazzi · Moto4EC xlsx
  "vincenzo di veroli": 2011, // Vincenzo Di Veroli · Moto4EC xlsx
  "ignacio galan": 2009, // Ignacio Galán · Moto4EC xlsx
  "eneko osorio": 2010, // Eneko Osorio · Moto4EC xlsx
  "david sanchez": 2010, // David Sánchez · Moto4EC xlsx
  "afonso almeida": 2009, // Afonso Almeida · Moto4EC xlsx
  "fynn kratochwil": 2010, // Fynn Kratochwil · Moto4EC xlsx
  "jonathan ramila": 2012, // Jonathan Ramila · Moto4EC xlsx
  "alex debon": 2011, // Álex Debón · Moto4EC xlsx
  "victor cubeles": 2010, // Víctor Cubeles · Moto4EC xlsx
  "eric ruz": 2010, // Eric Ruz · Moto4EC xlsx
  "edoardo savino": 2011, // Edoardo Savino · Moto4EC xlsx
  "oliver cantos": 2010, // Oliver Cantos · Moto4EC xlsx
  "qabil irfan": 2012, // Qabil Irfan · Moto4EC xlsx
  "alfonsi daquigan": 2009, // Alfonsi Daquigan · Moto4EC xlsx
  "kotaro togashi": 2011, // Kotaro Togashi · Moto4EC xlsx
  "evan boxberger": 2009, // Evan Boxberger · Moto4EC xlsx
  "antoine nativi": 2009, // Antoine Nativi · Moto4EC xlsx
  "ethan sparks": 2010, // Ethan Sparks · Moto4EC xlsx
  "alessio arnold": 2010, // Alessio Arnold · Moto4EC xlsx
  "rafael budginaite": 2012, // Rafael Budginaite · Moto4EC xlsx
  "samuel castiblanques": 2009, // Samuel Castiblanques · Moto4EC xlsx
  "izan rodriguez": 2010, // Izan Rodriguez · Moto4EC xlsx
  "jose reyes": 2012, // Jose Reyes · Moto4EC xlsx
  "andrzej kupczynski": 2012, // Andrzej Kupczyński · Moto4EC xlsx
  "david peris": 2012, // David Peris · Moto4EC xlsx
  "gabriel tesini": 2009, // Gabriel Tesini · Moto4EC xlsx
  "noprutpong bunprawes": 2008, // Noprutpong Bunprawes · Moto4EC xlsx
  "thias wenzel": 2008, // Thias Wenzel · Moto4EC xlsx
  "valdemar mellgren": 2008, // Valdemar Mellgren · Moto4EC xlsx
  "matteo masili": 2008, // Matteo Masili · Moto4EC xlsx
  "nikola miroslavov": 2009, // Nikola Miroslavov · Moto4EC xlsx
  "marc antoine audard": 2009, // Marc Antoine Audard · Moto4EC xlsx
  "matteo berger": 2009, // Matteo Berger · Moto4EC xlsx
  "alessio paglioni": 2009, // Alessio Paglioni · Moto4EC xlsx
  "anina urlass": 2010, // Anina Urlass · Moto4EC xlsx
  "tom rolin": 2009, // Tom Rolin · Moto4EC xlsx
  "andres garcia": 2010, // Andres Garcia · Moto4EC xlsx
  "gabriel pio": 2010, // Gabriel Pio · Moto4EC xlsx
  "tian krsevan": 2011, // Tian Krsevan · Moto4EC xlsx
  "nolann macary": 2011, // Nolann Macary · Moto4EC xlsx
  "ziven rozul abiy salim": 2011, // Ziven Rozul Abiy Salim · Moto4EC xlsx
  "pedro matos": 2010, // Pedro Matos · Moto4EC xlsx
  "mattia rutigliano": 2010, // Mattia Rutigliano · Moto4EC xlsx
  "teerin jacob fleming": 2010, // Teerin Jacob Fleming · Moto4EC xlsx
  "archie schmidt": 2009, // Archie Schmidt · Moto4EC xlsx
  "roman durdis": 2011, // Roman Durdis · Moto4EC xlsx
  "lorenzo fino": 2011, // Lorenzo Fino · Moto4EC xlsx
  "siegert robin": 2011, // Siegert Robin · Moto4EC xlsx
  "joel mora": 2010, // Joel Mora · Moto4EC xlsx
  "aeimnoi pongkhun": 2010, // Aeimnoi Pongkhun · Moto4EC xlsx
  "nicolas jimenez": 2011, // Nicolás Jiménez · Moto4EC xlsx
  "kevin cancellieri": 2011, // Kevin Cancellieri · Moto4EC xlsx
  "luuk borggreve": 2011, // Luuk Borggreve · Moto4EC xlsx
  "cesc obiol": 2012, // Cesc Obiol · Moto4EC xlsx
  "daniel climent": 2012, // Daniel Climent · Moto4EC xlsx
  "miguel roig quero": 2011, // Miguel Roig Quero · Moto4EC xlsx
  "luca rizzi": 2012, // Luca Rizzi · Moto4EC xlsx
  "iker rodriguez": 2011, // Iker Rodriguez · Moto4EC xlsx
  "julia jantarska": 2012, // Julia Jantarska · Moto4EC xlsx
  "hayato chishiki": 2011, // Hayato Chishiki · Moto4EC xlsx
  "david gomez": 2011, // David Gomez · Moto4EC xlsx
  "sebastian ferrucci": 2011, // Sebastian Ferrucci · Moto4EC xlsx
  "smilla gottlich": 2011, // Smilla Göttlich · Moto4EC xlsx
  "luuk de vries": 2011, // Luuk de Vries · Moto4EC xlsx
  "matteo agostino": 2012, // Matteo Agostino · Moto4EC xlsx
  "judd plaisted": 2012, // Judd Plaisted · Moto4EC xlsx
  "leonardo fabio cabrera": 2011, // Leonardo Fabio Cabrera · Moto4EC xlsx
  "jaden immanuel": 2012, // Jaden Immanuel · Moto4EC xlsx
  "alexandre caba": 2012, // Alexandre Cabá · Moto4EC xlsx
  "marco holt": 2012, // Marco Holt · Moto4EC xlsx
  "davide dotta": 2012, // Davide Dotta · Moto4EC xlsx
  "florian francois": 2012, // Florian François · Moto4EC xlsx
  // R3 World Cup
  "riichi takahira": 2009, // Riichi Takahira · R3Cup xlsx
  "xarly mendez": 2010, // Xarly Mendez · R3Cup xlsx
  "aymon bocanegra": 2010, // Aymon Bocanegra · R3Cup xlsx
  "heitor santana": 2012, // Heitor Santana · R3Cup xlsx
  "mario salles": 2008, // Mario Salles · R3Cup xlsx
  "emanuele pastore": 2007, // Emanuele Pastore · R3Cup xlsx
  "mauro gomez": 2009, // Mauro Gomez · R3Cup xlsx
  "christopher clark": 2006, // Christopher Clark · R3Cup xlsx
  "angelo mottola": 2009, // Angelo Mottola · R3Cup xlsx
  "alessandro binder": 2008, // Alessandro Binder · R3Cup xlsx
  "rintaro takemoto": 2008, // Rintaro Takemoto · R3Cup xlsx
  "hinata okada": 2009, // Hinata Okada · R3Cup xlsx
  "teeranal tabtim": 2006, // Teeranal Tabtim · R3Cup xlsx
  "valentino knezovic": 2009, // Valentino Knezovic · R3Cup xlsx
  "hunter corney": 2011, // Hunter Corney · R3Cup xlsx
  "nathan bettencourt": 2010, // Nathan Bettencourt · R3Cup xlsx
  "salvatore germano": 2007, // Salvatore Germano · R3Cup xlsx
  "indi schunselaar": 2010, // Indi Schunselaar · R3Cup xlsx
  "daniel krabacher": 2008, // Daniel Krabacher · R3Cup xlsx
  "ruggero berti": 2007, // Ruggero Berti · R3Cup xlsx
  "frederico guimaraes": 2010, // Frederico Guimaraes · R3Cup xlsx
  "francisco pires": 2006, // Francisco Pires · R3Cup xlsx
  "greg marshall": 2007, // Greg Marshall · R3Cup xlsx
  "charlie huntingford": 2009, // Charlie Huntingford · R3Cup xlsx
  "leonardo marques": 2010, // Leonardo Marques · R3Cup xlsx
  "jean kento turner": 2008, // Jean Kento Turner · R3Cup xlsx
  "louis papelard": 2008, // Louis Papelard · R3Cup xlsx
  "kakeru okunuki": 2007, // Kakeru Okunuki · R3Cup xlsx
  "romeo moneyron": 2008, // Romeo Moneyron · R3Cup xlsx
  // Libres al empezar
  "dani pedrosa": 1985, // Dani Pedrosa · Wikipedia (29-09-1985)
  "cal crutchlow": 1985, // Cal Crutchlow · motorsport.com
  "aleix espargaro": 1989, // Aleix Espargaró · motorsport.com
  "michele pirro": 1986, // Michele Pirro · Wikipedia (05-07-1986)
  "stefan bradl": 1989, // Stefan Bradl · motorsport.com
  "pol espargaro": 1991, // Pol Espargaró · motorsport.com
  "lorenzo savadori": 1993, // Lorenzo Savadori · Wikipedia (04-04-1993)
  "augusto fernandez": 1997, // Augusto Fernández · Wikipedia (23-09-1997)
  "jonas folger": 1993, // Jonás Folger · motoplanete.com (13-08-1993)
  "takaaki nakagami": 1992, // Takaaki Nakagami · motorsport.com
  "xabier zurutuza": 2006, // Xabier Zurutuza · motorsport-magazin.com
  "andrea iannone": 1989, // Andrea Iannone · motorsport.com 2026
  "tito rabat": 1989, // Tito Rabat · motorsport.com
  "scott redding": 1993, // Scott Redding · WorldSBK, lista biográfica de inscritos
  "bradley smith": 1990, // Bradley Smith · Wikipedia (28-11-1990)
  "jordi torres": 1987, // Jordi Torres · Wikipedia (27-08-1987)
  "darryn binder": 1998, // Darryn Binder · motorsport.com
  "noah dettwiler": 2005, // Noah Dettwiler · Wikipedia (26-04-2005)
  "ornella ongaro": 1990, // Ornella Ongaro · WorldSBK, lista biográfica de inscritos
  "ran yochay": 2002, // Ran Yochay · WorldSBK, lista biográfica de inscritos
  "andrea sibaja": 1992, // Andrea Sibaja · WorldSBK, lista biográfica de inscritos
  "nicole van aswegen": 1986, // Nicole van Aswegen · SIN VERIFICAR (edad de los datos)
  "lena kemmer": 2004, // Lena Kemmer · WorldSBK, lista biográfica de inscritos
  "luna hirano": 1999, // Luna Hirano · WorldSBK, lista biográfica de inscritos
  "jamie hanks-elliott": 2003, // Jamie Hanks-Elliott · motoplanete.com (2003)
  "krystal silfa": 2004, // Krystal Silfa · SIN VERIFICAR (edad de los datos)
  "sara varon": 2003, // Sara Varon · WorldSBK, lista biográfica de inscritos
  "jessica howden": 2003, // Jessica Howden · WorldSBK, lista biográfica de inscritos
  "rosa jimenez": 2009, // Rosa Jiménez · SIN VERIFICAR (edad de los datos)
  "elisabetta monti": 2010, // Elisabetta Monti · SIN VERIFICAR (edad de los datos)
  "ginevra minelli": 2009, // Ginevra Minelli · SIN VERIFICAR (edad de los datos)
  "saidatul zakirah": 2008, // Saidatul Zakirah · SIN VERIFICAR (edad de los datos)
  "tetsuta nagashima": 1992, // Tetsuta Nagashima · motoplanete.com (02-07-1992)
  "marcel schrotter": 1993, // Marcel Schrötter · WorldSBK, lista biográfica de inscritos
  "bo bendsneyder": 1999, // Bo Bendsneyder · WorldSBK, lista biográfica de inscritos
  "kaito toba": 2000, // Kaito Toba · WorldSBK, lista biográfica de inscritos
  "niki tuuli": 1995, // Niki Tuuli · WorldSBK, lista biográfica de inscritos 2026
  "luke power": 2004, // Luke Power · WorldSBK, lista biográfica de inscritos
  "twan smits": 2004, // Twan Smits · edad publicada: 22 años en agosto de 2026 (euromoto.racing)
  "yuki kunii": 2003, // Yuki Kunii · motorsport.com
  "jack kennedy": 1987, // Jack Kennedy · WorldSBK, lista biográfica de inscritos 2026
  "kevin zannoni": 2000, // Kevin Zannoni · Wikipedia en alemán / everybodywiki (08-09-2000)
  "kadir erbay": 2006, // Kadir Erbay · everybodywiki (24-08-2006)
  "martim jesus": 2008, // Martim Jesus · StockECH xlsx
  "dirk geiger": 2002, // Dirk Geiger · WorldSBK, lista biográfica de inscritos 2026
  "luke stapleford": 1991, // Luke Stapleford · motoplanete.com (1991)
  "daniel mogeda": 2005, // Daniel Mogeda · WorldSBK, lista biográfica de inscritos
  "oliver svendsen": 2004, // Oliver Svendsen · edad publicada: 22 años en julio de 2026 (euromoto.racing)
  "leon haslam": 1983, // Leon Haslam · Wikipedia (31-05-1983)
  "kyle ryde": 1997, // Kyle Ryde · Wikipedia (22-07-1997)
  "bradley ray": 1997, // Bradley Ray · Wikipedia (16-05-1997)
  "alejandra fernandez": 2009, // Alejandra Fernández · SIN VERIFICAR (edad de los datos)
  "zaqhwan zaidi": 1995, // Zaqhwan Zaidi · WorldSBK, lista biográfica de inscritos
};

/** Año de nacimiento real de un piloto de los datos (null si no está). */
export function realBirthYearOf(name) {
  if (!name) return null;
  const key = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return RIDER_BIRTH_YEARS[key] ?? null;
}
