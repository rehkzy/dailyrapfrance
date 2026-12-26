import EXTRA_ARTISTS from "@/content/artists-extra.json";
/*
 * Sources Deezer de chaque thème — LA référence partagée par :
 *   - app/api/blindtest/pool/route.ts   (le pool de titres)
 *   - app/api/blindtest/theme-art/route.ts (la photo de couverture : 1er ou 2 premiers noms)
 *   - lib/themes.ts (le catalogue affiché) doit avoir une entrée par id présent ici.
 *
 * Deux façons de sourcer :
 *   - par ARTISTES (top Deezer de chaque nom, complété par les albums si trop court) — pour
 *     les thèmes "scène", "génération", "région", "artiste unique" ;
 *   - par PLAYLISTS Deezer (éditoriales) — pour les styles qui sont une propriété des
 *     morceaux (drill, trap) et les tops du moment.
 *
 * Curation mise à jour le 25/10/2026 d'après les classements 2026 (Spotify France, SNEP,
 * Flammes 2026, NRJ Music Awards 2026) et la presse spécialisée. Les noms sont en minuscules
 * telles que recherchées via /search/artist (la résolution choisit l'homonyme le plus suivi).
 */

export const THEME_PLAYLISTS: Record<string, number[]> = {
  // Époques — playlists éditoriales Deezer "Rapstars"
  "90s": [1182010551],
  "2000s": [4676814864],
  "2010s": [5175061384],
  recent: [9563400362],
  // Styles sourcés par playlists (le style est une propriété des morceaux)
  drill: [3110361646, 8059169502],
  trap: [14055911981, 11116884244],
  // Du moment — "Rap Français Viral 2026 / sons TikTok"
  viral: [7764652862],
};
// Playlists Spotify publiques du compte DailyRapFrance → thèmes « Playlists DailyRap ».
// Les titres sont retrouvés sur Deezer pour l'extrait (lib/spotifyPlaylist.ts).
export const THEME_SPOTIFY: Record<string, string> = {
  "pl-rap-fr-2026": "41WncftfUDIPgKaQgLqoE8",
  "pl-radar": "4v3Fs4airsfeUO6bLMc2St",
  "pl-nouvelle-gen": "67ZnzomC0I0166qHeXUJGN",
  "pl-tiktok": "10T9UiDOKGzp32Spgas4zl",
  "pl-mood-triste": "6a9wyuAlGPMH4NwYSIdFUw",
  "pl-perdu": "6zy9hpSPHEYCXvrPKDCgjN",
  "pl-pepites": "5QEKv3715Vcq3TaMAnX9WB",
  "pl-booba": "55Rf5L4ybvL2rQtqMRVqQr",
  "pl-ete": "5vJueNhskJpWGCf3qzXJ7n",
  "pl-nouvel-an": "2o87Om5AyHaOSjUSl8XUuq",
  "pl-chretien": "029HD7FTZZGDRiCTWZZCIR",
  "pl-deutsch": "51G4MhDKvsojKXCDtAyQp5",
  "pl-polak": "09S0JJXyGCYAfjibTMYGlI",
  "pl-nigerian": "1yXLoBWQcZphEEOFGjWMp5",
  "pl-nederhop": "2iiyDFDAxfhMWlFHJBLeaH",
};

export const ALL_DECADE_PLAYLISTS = [1182010551, 4676814864, 5175061384, 9563400362];

export const THEME_ARTISTS: Record<string, string[]> = {
  // --- Du moment -------------------------------------------------------------------------
  // Les 12 artistes les plus streamés de 2026 (Spotify France, juillet 2026 + Wrapped 2025)
  // Noël en famille : des voix que les parents ET les ados reconnaissent, 90s → 2026
  "noel-famille": ["mc solaar", "iam", "diam's", "soprano", "sexion d'assaut", "bigflo & oli", "black m", "gims", "orelsan", "jul", "naps", "tiakola"],
  // Top 10 des artistes les plus écoutés en France en 2026 (Spotify Wrapped) + les révélations de l'année.
  "hits-2026": ["jul", "ninho", "werenoi", "gims", "plk", "tiakola", "theodora", "sdm", "pnl", "la rvfleuze", "nono la grinta", "mauvais djo"],
  // Nouvelle génération 2025-2026 (révélations Flammes / NRJ, n°1 2026)
  "nouvelle-gen": ["la rvfleuze", "mauvais djo", "lagui", "jolagreen23", "r2", "nono la grinta", "rnboi", "l2b", "typhee", "zed", "bilouki", "la mano 1.9", "theodora"],
  // Albums 2026 — les sorties marquantes de l'année
  "albums-2026": ["ninho", "plk", "la rvfleuze", "bigflo & oli", "gradur", "lagui", "jul", "alonzo", "la fouine", "kaaris", "ziak", "booba", "zkr", "makala"],
  // Duos & groupes
  duos: ["bigflo & oli", "djadja & dinaz", "pnl", "l2b", "triangle des bermudes", "caballero & jeanjass", "13 organisé", "scylla", "furax barbarossa"],

  // --- Styles ----------------------------------------------------------------------------
  // "suikoden" / "le wombat" retirés : introuvables sur Deezer, la résolution retombait sur un homonyme hors-sujet.
  cloud: ["josman", "fixpen sill", "lomepal", "laylow", "so la lune", "hamza"],
  hardcore: ["kaaris", "kalash criminel", "alkpote", "seth gueko", "rohff"],
  boombap: ["iam", "suprême ntm", "oxmo puccino", "kery james"],
  melodique: ["pnl", "hamza", "tiakola", "so la lune", "bouss", "jul"],
  conscient: ["kery james", "médine", "youssoupha", "bigflo & oli", "disiz"],
  jersey: ["kerchak", "favé", "sto", "thahomey"],
  afro: ["tiakola", "himra", "keblack", "franglish", "soolking", "danyl", "aya nakamura"],
  "nouvelle-pop": ["theodora", "rsko", "franglish", "keblack", "aya nakamura", "disiz"],
  plume: ["scylla", "furax barbarossa", "absolem", "grems", "aketo", "nekfeu", "alpha wann"],
  "lagui-sadek": ["lagui", "sadek"],

  // --- Régions ---------------------------------------------------------------------------
  "93": ["kaaris", "mac tyer", "vald", "kalash criminel", "maes", "diddi trix", "werenoi", "leto", "sofiane", "sadek", "hornet la frappe", "suprême ntm", "dinos", "4keus", "landy", "youv dee"],
  "91": ["pnl", "niska", "koba lad", "ol kainry", "ninho", "zola", "luv resval", "sinik", "alkpote", "bolemvn"],
  "92": ["booba", "ali", "sdm", "benash", "jolagreen23", "lunatic", "da uzi"],
  "77": ["djadja & dinaz", "rk", "timal", "houdi"],
  "78": ["la fouine", "hatik"],
  "75": ["plk", "la rvfleuze", "la mano 1.9", "guy2bezbar", "nekfeu", "alpha wann", "r2"],
  "94": ["l2b", "bouss", "danyl", "sefyu", "rohff", "mafia k'1 fry", "rim'k", "113", "kery james", "intouchable"],
  "13": ["jul", "sch", "soprano", "alonzo", "naps", "soso maness", "akhenaton", "shurik'n", "lagui", "typhee", "zamdane", "kofs", "elams"],
  "69": ["ashe 22", "sasso", "khali", "zeu", "lyonzon"],
  "59": ["gradur", "zkr", "bekar", "ben plg"],
  "31": ["bigflo & oli", "samir flynn"],
  belgique: ["damso", "hamza", "green montana", "frenetik", "caballero & jeanjass", "roméo elvis", "isha", "limsa d'aulnay"],
  suisse: ["al-walid", "makala", "chien bleu", "slimka", "varnish la piscine", "di-meh"],
  quebec: ["loud", "koriass", "souldia", "fouki", "rowjay", "mike shabb"],
  antilles: ["meryl", "kalash", "bamby", "creamy g", "kalash criminel"],
  // --- Maghreb : scène locale + artistes français originaires du pays ---------------------
  maroc: ["elgrandetoto", "stormy", "dizzy dros", "don bigg", "7liwa", "tagne", "smallx", "snor", "khtek", "draganov", "lferda", "shayfeen", "maes", "lartiste", "niro", "kofs"],
  algerie: ["soolking", "didine canon 16", "lotfi double kanon", "flenn", "phobia isaac", "mister you", "lacrim", "rim'k", "l'algérino", "hornet la frappe"],
  tunisie: ["balti", "samara", "kaso", "sanfara", "a.l.a", "klay bbj", "nordo", "jenjoon", "4lfa"],
  maghreb: ["elgrandetoto", "soolking", "balti", "stormy", "maes", "didine canon 16", "samara", "lartiste", "dizzy dros", "l'algérino", "draganov", "tagne", "kaso", "lacrim", "mister you", "niro"],

  // --- Artistes (un seul) ----------------------------------------------------------------
  "artist-aya": ["aya nakamura"],
  "artist-ninho": ["ninho"],
  "artist-booba": ["booba"],
  "artist-pnl": ["pnl"],
  "artist-sch": ["sch"],
  "artist-jul": ["jul"],
  "artist-nekfeu": ["nekfeu"],
  "artist-badara": ["badara"],
  "artist-werenoi": ["werenoi"],
  "artist-benef": ["benef"],
  "artist-djadja-dinaz": ["djadja & dinaz"],
  "artist-bouss": ["bouss"],
  "artist-maes": ["maes"],
  "artist-algerino": ["l'algerino"],
  "artist-niro": ["niro"],
  "artist-elgrandetoto": ["elgrandetoto"],
  "artist-stormy": ["stormy"],
  "artist-balti": ["balti"],
  "artist-soolking": ["soolking"],
  "artist-koba-lad": ["koba lad"],
  "artist-zola": ["zola"],
  "artist-leto": ["leto"],
  "artist-dinos": ["dinos"],
  "artist-rim-k": ["rim'k"],
  "artist-lacrim": ["lacrim"],
  "artist-guy2bezbar": ["guy2bezbar"],
  "artist-fave": ["favé"],
  "artist-luther": ["luther"],
  "artist-zed": ["zed"],
  "artist-youssoupha": ["youssoupha"],
  "artist-kery-james": ["kery james"],
  "artist-sexion-d-assaut": ["sexion d'assaut"],
  "artist-lefa": ["lefa"],
  "artist-rohff": ["rohff"],
  "artist-sniper": ["sniper"],
  "artist-iam": ["iam"],
  "artist-supreme-ntm": ["suprême ntm"],
  "artist-oxmo-puccino": ["oxmo puccino"],
  "artist-disiz": ["disiz"],
  "artist-hatik": ["hatik"],
  "artist-bosh": ["bosh"],
  "artist-timal": ["timal"],
  "artist-kalash-criminel": ["kalash criminel"],
  "artist-gambi": ["gambi"],
  "artist-naza": ["naza"],
  "artist-dosseh": ["dosseh"],
  "artist-kekra": ["kekra"],
  "artist-alpha-wann": ["alpha wann"],
  "artist-nemir": ["nemir"],
  "artist-yvnnis": ["yvnnis"],
  "artist-zamdane": ["zamdane"],
  "artist-sadek": ["sadek"],
  "artist-keblack": ["keblack"],
  "artist-franglish": ["franglish"],
  "artist-jok-air": ["jok'air"],
  "artist-vegedream": ["vegedream"],
  "artist-seth-gueko": ["seth gueko"],
  "artist-jazzy-bazz": ["jazzy bazz"],
  "artist-luv-resval": ["luv resval"],
  "artist-tayc": ["tayc"],
  "classics-booba": ["booba"],
  "classics-rohff": ["rohff"],
  "classics-sexion-d-assaut": ["sexion d'assaut"],
  "classics-nekfeu": ["nekfeu"],
  "classics-pnl": ["pnl"],
  "classics-jul": ["jul"],
  "classics-ninho": ["ninho"],
  "classics-sch": ["sch"],
  "classics-damso": ["damso"],
  "classics-orelsan": ["orelsan"],
  "classics-iam": ["iam"],
  "classics-supreme-ntm": ["suprême ntm"],
  "classics-kaaris": ["kaaris"],
  "classics-niska": ["niska"],
  "classics-la-fouine": ["la fouine"],
  "classics-soprano": ["soprano"],
  "classics-gims": ["gims"],
  "classics-lacrim": ["lacrim"],
  "classics-vald": ["vald"],
  "classics-youssoupha": ["youssoupha"],
  "classics-kery-james": ["kery james"],
  "classics-oxmo-puccino": ["oxmo puccino"],
  "classics-sniper": ["sniper"],
  "classics-113": ["113"],
  "classics-sefyu": ["sefyu"],
  "classics-gradur": ["gradur"],
  "classics-alonzo": ["alonzo"],
  "classics-lomepal": ["lomepal"],
  "classics-bigflo-oli": ["bigflo & oli"],
  "classics-hamza": ["hamza"],
  "artist-mmz": ["mmz"],
  "artist-sofiane": ["sofiane"],
  "artist-heuss-lenfoire": ["heuss l'enfoiré"],
  "artist-didine": ["didine canon 16"],
  "artist-dizzy-dros": ["dizzy dros"],
  ...Object.fromEntries(EXTRA_ARTISTS.map((a) => [`artist-${a.slug}`, [a.name.toLowerCase()]])),
  "artist-rvfleuze": ["la rvfleuze"],
  "artist-gims": ["gims"],
  "artist-plk": ["plk"],
  "artist-sdm": ["sdm"],
  "artist-damso": ["damso"],
  "artist-tiakola": ["tiakola"],
  "artist-hamza": ["hamza"],
  "artist-gazo": ["gazo"],
  "artist-lagui": ["lagui"],
  "artist-l2b": ["l2b"],
  "artist-orelsan": ["orelsan"],
  "artist-bigflo-oli": ["bigflo & oli"],
  "artist-alonzo": ["alonzo"],
  "artist-la-fouine": ["la fouine"],
  "artist-gradur": ["gradur"],
  "artist-kaaris": ["kaaris"],
  "artist-josman": ["josman"],
  "artist-theodora": ["theodora"],
  "artist-freeze": ["freeze corleone"],
  "artist-ziak": ["ziak"],
  "artist-laylow": ["laylow"],
  "artist-lomepal": ["lomepal"],
  "artist-vald": ["vald"],
  "artist-niska": ["niska"],
  "artist-mauvais-djo": ["mauvais djo"],
  "artist-jolagreen23": ["jolagreen23"],
  "artist-zkr": ["zkr"],
  "artist-soprano": ["soprano"],
  "artist-dadju": ["dadju"],
};

// Thèmes dont les titres sont figés (IDs vérifiés) — voir pool/route.ts.
/*
 * Thèmes à LISTE DE TITRES — quand le thème est une sélection de morceaux précis (tubes de
 * l'année, classiques de Noël, bangers de soirée) et non une scène d'artistes. Chaque titre
 * est retrouvé sur Deezer (lib/spotifyPlaylist.ts › matchOnDeezer). Si le thème a aussi une
 * liste d'artistes dans THEME_ARTISTS, elle complète la sélection (un tiers du pool au plus).
 */
export const THEME_WANTED: Record<string, { title: string; artist: string }[]> = {
  // Rétro 2026 — titres les plus écoutés en France (Spotify Wrapped, 2 déc. 2026) + singles marquants.
  "hits-2026": [
    { title: "melodrama", artist: "disiz" }, { title: "LOVE YOU", artist: "Nono La Grinta" }, { title: "Pocahontas", artist: "PLK" },
    { title: "MON BÉBÉ", artist: "RnBoi" }, { title: "Pilé", artist: "Mauvais Djo" }, { title: "B.M.S", artist: "Rambo Goyard" },
    { title: "Sexy Nana", artist: "Aya Nakamura" }, { title: "Pineapple", artist: "Leto" }, { title: "Maladie", artist: "Mauvais Djo" },
    { title: "RENÉ CAOVILLA", artist: "Gambi" }, { title: "Wagyu", artist: "Mauvais Djo" }, { title: "Ma préférée", artist: "Jul" },
    { title: "Mélo décalé", artist: "Tiakola" }, { title: "Soleil", artist: "Gims" },
  ],
  // Noël : les classiques que toute la famille reconnaît (tous genres).
  "noel-classiques": [
    { title: "All I Want for Christmas Is You", artist: "Mariah Carey" }, { title: "Last Christmas", artist: "Wham!" },
    { title: "Rockin' Around the Christmas Tree", artist: "Brenda Lee" }, { title: "Jingle Bell Rock", artist: "Bobby Helms" },
    { title: "It's Beginning to Look a Lot Like Christmas", artist: "Michael Bublé" }, { title: "Santa Tell Me", artist: "Ariana Grande" },
    { title: "Feliz Navidad", artist: "José Feliciano" }, { title: "Let It Snow! Let It Snow! Let It Snow!", artist: "Dean Martin" },
    { title: "Underneath the Tree", artist: "Kelly Clarkson" }, { title: "It's the Most Wonderful Time of the Year", artist: "Andy Williams" },
    { title: "Happy Xmas (War Is Over)", artist: "John Lennon" }, { title: "Driving Home for Christmas", artist: "Chris Rea" },
    { title: "Petit Papa Noël", artist: "Tino Rossi" }, { title: "Santa Claus Is Coming To Town", artist: "Jackson 5" },
    { title: "Snowman", artist: "Sia" }, { title: "Mistletoe", artist: "Justin Bieber" },
    { title: "Do They Know It's Christmas?", artist: "Band Aid" }, { title: "Merry Christmas", artist: "Ed Sheeran" },
    { title: "White Christmas", artist: "Bing Crosby" }, { title: "Christmas (Baby Please Come Home)", artist: "Darlene Love" },
    { title: "Wonderful Christmastime", artist: "Paul McCartney" }, { title: "Jingle Bells", artist: "Frank Sinatra" },
    { title: "A Holly Jolly Christmas", artist: "Burl Ives" }, { title: "Santa Baby", artist: "Eartha Kitt" },
    { title: "Thank God It's Christmas", artist: "Queen" }, { title: "Step Into Christmas", artist: "Elton John" },
    { title: "Fairytale of New York", artist: "The Pogues" }, { title: "Merry Christmas Everyone", artist: "Shakin' Stevens" },
    { title: "Sleigh Ride", artist: "The Ronettes" }, { title: "Run Rudolph Run", artist: "Chuck Berry" },
    { title: "One More Sleep", artist: "Leona Lewis" }, { title: "Christmas Tree Farm", artist: "Taylor Swift" },
    { title: "Like It's Christmas", artist: "Jonas Brothers" }, { title: "Cozy Little Christmas", artist: "Katy Perry" },
    { title: "Blue Christmas", artist: "Elvis Presley" }, { title: "Winter Wonderland", artist: "Michael Bublé" },
  ],
  // Réveillon : les bangers rap FR sur lesquels tout le monde crie le refrain.
  reveillon: [
    { title: "Bande organisée", artist: "Kofs" }, { title: "Tchikita", artist: "Jul" }, { title: "On m'appelle l'ovni", artist: "Jul" },
    { title: "La kiffance", artist: "Naps" }, { title: "Best life", artist: "Naps" }, { title: "Sapés comme jamais", artist: "Gims" },
    { title: "Bella", artist: "Gims" }, { title: "Wati by Night", artist: "Sexion d'Assaut" }, { title: "Djadja", artist: "Aya Nakamura" },
    { title: "Pookie", artist: "Aya Nakamura" }, { title: "Réseaux", artist: "Niska" }, { title: "Matuidi Charo (PSG)", artist: "Niska" },
    { title: "Afro Trap Part. 3 (Champions League)", artist: "MHD" }, { title: "A Kele Nta", artist: "MHD" }, { title: "Ne reviens pas", artist: "Gradur" },
    { title: "Khapta", artist: "Heuss L'enfoiré" }, { title: "Moulaga", artist: "Heuss L'enfoiré" }, { title: "Suavemente", artist: "Soolking" },
    { title: "Dalida", artist: "Soolking" }, { title: "Casanova", artist: "Soolking" }, { title: "Les menottes (Tching Tchang Tchong)", artist: "L'Algérino" },
    { title: "Chocolat", artist: "Lartiste" }, { title: "Popopop", artist: "Gambi" }, { title: "Ramenez la coupe à la maison", artist: "Vegedream" },
    { title: "Gasolina", artist: "Tiakola" }, { title: "DIE", artist: "Gazo" }, { title: "Jefe", artist: "Ninho" },
    { title: "Bolide allemand", artist: "SDM" }, { title: "Fade Up", artist: "Zeg P" }, { title: "Reine", artist: "Dadju" },
    { title: "Bazardée", artist: "KeBlack" }, { title: "DKR", artist: "Booba" },
    { title: "Macarena", artist: "Damso" }, { title: "Sur ma route", artist: "Black M" }, { title: "Petrouchka", artist: "Soso Maness" },
    { title: "Zumba Cafew", artist: "Soso Maness" }, { title: "Djomb", artist: "Bosh" }, { title: "Tout va bien", artist: "Alonzo" },
    { title: "Mon bébé", artist: "RnBoi" }, { title: "melodrama", artist: "disiz" }, { title: "Pilé", artist: "Mauvais Djo" },
  ],
};

/*
 * Thèmes « albums du moment » — uniquement les titres des projets sortis depuis `days` jours
 * par ces artistes (se vide tout seul quand les albums vieillissent : mettre la liste à jour).
 * Liste du 24/12/2026 : sorties du 4, 11 et 18 décembre.
 */
export const THEME_FRESH_ALBUMS: Record<string, { artists: string[]; days: number }> = {
  "albums-du-moment": { artists: ["jul", "laylow", "alpha wann", "zamdane", "tif", "le crime", "bouss", "rk", "da uzi", "jksn"], days: 60 },
};

export const FIXED_TRACK_THEME_IDS = ["imene-elle-give", "artist-benef", "artist-mmz"];

// Visage(s) de couverture — le ou les deux premiers noms de la liste, sauf exceptions.
export const THEME_LEAD_OVERRIDES: Record<string, string[]> = {
  gimmicks: ["kaaris", "ninho"],
  memes: ["ninho", "koba lad"],
  "13": ["jul", "sch"],
  "imene-elle-give": ["dadju"],
  "hits-2026": ["theodora", "jul"],
  "noel-classiques": ["mariah carey", "wham!"],
  reveillon: ["jul", "gims"],
  "albums-du-moment": ["jul", "laylow"],
  "nouvelle-gen": ["la rvfleuze", "mauvais djo"],
  belgique: ["damso", "hamza"],
  "nouvelle-pop": ["theodora", "rsko"],
  "69": ["ashe 22", "sasso"],
  maroc: ["elgrandetoto", "stormy"],
  algerie: ["soolking", "didine canon 16"],
  tunisie: ["balti", "samara"],
  maghreb: ["elgrandetoto", "soolking"],
};

export function themeLeadArtists(id: string): string[] | null {
  if (THEME_LEAD_OVERRIDES[id]) return THEME_LEAD_OVERRIDES[id];
  const list = THEME_ARTISTS[id];
  if (!list) return null;
  return list.slice(0, 1);
}
