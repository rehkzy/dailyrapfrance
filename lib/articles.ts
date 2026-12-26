/*
 * Les guides de la rédaction — articles longs, écrits à la main (pas de gabarit) : règles du
 * jeu, culture rap français, conseils d'organisation. Une seule source pour /guides, les
 * pages /guides/<slug> et le sitemap.
 */
export type ArticleBlock = { h2?: string; p?: string[]; ul?: string[] };

export type Article = {
  slug: string;
  title: string;
  description: string;
  kicker: string;
  /** ISO — date de publication affichée et donnée aux moteurs. */
  date: string;
  minutes: number;
  intro: string;
  blocks: ArticleBlock[];
  /** Bouton en fin d'article. */
  cta: { href: string; label: string };
  /** Avertissement affiché sous l'introduction (guides « Industrie »). */
  note?: string;
  /** Sources citées en bas de l'article. */
  sources?: { label: string; url: string }[];
};

import { INDUSTRIE } from "@/lib/articlesIndustrie";

const REDACTION: Article[] = [
  {
    slug: "regles-du-blind-test",
    title: "Les règles du blind test DailyRapFrance : points, modes et barème",
    description: "Comment se compte une partie de blind test rap français : ce qui rapporte des points, la différence entre mode facile et mode difficile, le bonus de rapidité et les règles à plusieurs.",
    kicker: "Règles du jeu",
    date: "2026-12-19",
    minutes: 5,
    intro: "Un extrait démarre, tu as trente secondes. La règle tient en une ligne, mais le barème, lui, mérite d'être expliqué : c'est lui qui fait la différence entre deux joueurs qui connaissent les mêmes morceaux.",
    blocks: [
      {
        h2: "Le principe d'une manche",
        p: [
          "Chaque manche joue un extrait de trente secondes tiré d'un morceau du thème choisi. Tu dois retrouver trois choses : le titre, l'artiste principal et, quand il y en a un, l'invité (le featuring). L'extrait ne commence pas forcément par le refrain : selon le morceau, tu peux tomber sur l'intro, un couplet ou un pont, et c'est ce qui rend deux parties différentes même sur un thème que tu connais par cœur.",
          "La manche se termine quand tu as tout trouvé ou quand le temps est écoulé. La pochette, le titre et les artistes sont alors révélés, avant de passer à l'extrait suivant.",
        ],
      },
      {
        h2: "Ce qui rapporte des points",
        p: ["Le barème est volontairement simple, pour qu'on puisse le recompter de tête en soirée :"],
        ul: [
          "Le titre : 1 point.",
          "L'artiste principal : 1 point.",
          "Le featuring : 2 points. C'est la réponse la plus difficile, parce qu'il faut reconnaître une deuxième voix, souvent sur quelques mesures seulement.",
          "La rapidité : un bonus qui diminue à mesure que l'extrait avance. Répondre dans les premières secondes rapporte nettement plus que répondre à la vingt-cinquième.",
        ],
      },
      {
        h2: "Mode facile ou mode difficile",
        p: [
          "En mode facile, le jeu te propose trois réponses et tu touches la bonne. C'est le format idéal pour découvrir un thème, pour jouer avec des gens qui écoutent peu de rap, ou pour les parties rapides sur téléphone.",
          "En mode difficile, plus de propositions : tu écris la réponse. Le jeu tolère les fautes de frappe courantes, les accents oubliés et les majuscules, mais il faut vraiment connaître le nom. C'est le mode qui départage les joueurs au classement, parce qu'on ne peut plus s'en sortir par élimination.",
        ],
      },
      {
        h2: "Les règles quand on joue à plusieurs",
        p: [
          "Sur un seul téléphone (mode entre potes, de deux à huit joueurs), l'extrait démarre et le premier qui reconnaît le son buzze et répond : bonne réponse, les points sont à lui ; mauvaise réponse, les autres reprennent la main. En salon en ligne, tout le monde entend le même extrait au même moment et répond sur son propre écran ; c'est le serveur qui donne le départ, pour que personne n'ait une seconde d'avance.",
          "En soirée, la télévision diffuse l'extrait et affiche le classement, et les téléphones servent de manettes. Dans les trois cas le barème est le même qu'en solo : seul le bonus de rapidité crée l'écart entre deux joueurs qui trouvent la même réponse.",
        ],
      },
      {
        h2: "Classement, série et défi de la semaine",
        p: [
          "Les parties solo jouées avec un compte comptent pour le classement. La série quotidienne récompense la régularité : elle augmente chaque jour où tu joues et retombe à zéro si tu sautes une journée. Le défi de la semaine, enfin, impose le même thème à tout le monde pendant sept jours, ce qui permet de comparer des scores obtenus dans les mêmes conditions.",
        ],
      },
      {
        h2: "Ce qui est interdit",
        p: [
          "Chercher les paroles sur un moteur de recherche pendant l'extrait, utiliser une application de reconnaissance musicale ou jouer avec plusieurs comptes fausse le classement pour tout le monde. Les scores manifestement truqués sont retirés. Le reste est permis, y compris chanter faux pour déconcentrer ses amis.",
        ],
      },
    ],
    cta: { href: "/jouer?mode=solo", label: "Lancer une partie" },
  },
  {
    slug: "lexique-du-rap-francais",
    title: "Lexique du rap français : 25 mots pour comprendre ce que tu écoutes",
    description: "Flow, punchline, topline, 808, ad-lib, featuring, mixtape : les mots du rap français expliqués simplement, avec ce qu'ils désignent vraiment dans un morceau.",
    kicker: "Culture rap",
    date: "2026-12-19",
    minutes: 6,
    intro: "On les lit dans les chroniques, on les entend en interview, et personne ne prend le temps de les définir. Voici le vocabulaire de base, classé par ce qu'il décrit : la voix, la production, les formats.",
    blocks: [
      {
        h2: "Les mots de la voix",
        ul: [
          "Flow : la manière de poser sa voix sur le rythme — le débit, les accents, les silences. Deux rappeurs peuvent dire le même texte avec deux flows opposés.",
          "Punchline : une phrase conçue pour marquer, par une image, un jeu de mots ou une chute. Elle fonctionne seule, sortie du morceau.",
          "Multisyllabique : une rime qui porte sur plusieurs syllabes à la suite, et non sur la dernière uniquement. C'est un des marqueurs de la technique d'écriture.",
          "Topline : la mélodie chantée ou fredonnée, souvent trouvée avant les paroles. Dans le rap mélodique, c'est elle qu'on retient.",
          "Ad-lib : les petits mots et sons ajoutés en fond derrière la voix principale. Ils servent de signature et permettent souvent de reconnaître un artiste en deux secondes.",
          "Backs : les doublages de voix qui renforcent la fin des phrases, en studio comme sur scène.",
          "Autotune : un correcteur de justesse utilisé comme effet. Poussé fort, il donne ce timbre métallique devenu une couleur à part entière.",
          "Freestyle : à l'origine un texte improvisé ; aujourd'hui, le plus souvent, un couplet sans refrain, écrit, posé sur une instrumentale.",
        ],
      },
      {
        h2: "Les mots de la production",
        ul: [
          "Prod ou instru : la musique sur laquelle on rappe. Son auteur est le beatmaker, parfois appelé producteur.",
          "Sample : un extrait d'un enregistrement existant, réutilisé et transformé. Le rap des années 90 en a fait sa matière première.",
          "BPM : le nombre de battements par minute, c'est-à-dire le tempo. Il donne une première idée du style avant même d'entendre la voix.",
          "808 : la basse très grave et longue, héritée d'une boîte à rythmes des années 80. Elle porte la trap et la drill.",
          "Hi-hats : les cymbales courtes qui tiennent le rythme. En trap, elles accélèrent par rafales.",
          "Drop : le moment où la rythmique entre ou revient après une montée.",
          "Tag : la courte signature sonore d'un beatmaker, placée au début de la prod.",
          "Mix et mastering : les deux dernières étapes, qui équilibrent les pistes entre elles puis donnent au morceau son volume final.",
        ],
      },
      {
        h2: "Les mots de la structure",
        ul: [
          "Mesure : l'unité de base, quatre temps. Un couplet classique en compte seize, d'où l'expression « un seize ».",
          "Refrain : la partie qui revient. Dans le rap actuel il est souvent chanté, parfois par un invité.",
          "Pont : un passage différent du couplet et du refrain, placé avant le dernier refrain pour relancer le morceau.",
          "Outro : la fin du morceau, quand elle est traitée comme une partie à part.",
        ],
      },
      {
        h2: "Les mots des sorties",
        ul: [
          "Featuring (ou feat) : la présence d'un invité sur le morceau. Dans notre blind test, c'est la réponse qui rapporte le plus.",
          "Single : un titre publié seul, avant ou en dehors d'un projet.",
          "EP : un format court, en général entre quatre et sept titres.",
          "Mixtape : un projet plus libre qu'un album, longtemps distribué gratuitement, aujourd'hui souvent vendu comme un album.",
          "Réédition : un album ressorti quelques mois plus tard avec des titres supplémentaires.",
        ],
      },
      {
        h2: "Pourquoi ce vocabulaire aide au blind test",
        p: [
          "Mettre un mot sur ce qu'on entend, c'est déjà l'entendre mieux. Repérer un tag de beatmaker, un ad-lib ou la couleur d'une 808 donne des indices avant même la première phrase du couplet : sur un extrait de trente secondes, ces deux ou trois secondes d'avance font toute la différence au bonus de rapidité.",
        ],
      },
    ],
    cta: { href: "/jouer?mode=solo", label: "Tester ton oreille" },
  },
  {
    slug: "courants-du-rap-francais",
    title: "Boom bap, trap, drill, cloud : reconnaître les grands courants du rap français",
    description: "Tempo, basses, batterie, façon de poser : les repères concrets pour distinguer le boom bap, la trap, la drill, le cloud rap, l'afro et la jersey dans le rap français.",
    kicker: "Culture rap",
    date: "2026-12-19",
    minutes: 6,
    intro: "Un style de rap se reconnaît d'abord à sa rythmique. Avant le texte et avant la voix, il y a un tempo, une batterie et une basse qui placent le morceau dans une famille. Voici comment les distinguer à l'oreille.",
    blocks: [
      {
        h2: "Le boom bap",
        p: [
          "C'est le son du rap des années 90. Le nom imite la batterie : un « boom » pour la grosse caisse, un « bap » pour la caisse claire. Le tempo est posé, autour de 85 à 95 battements par minute, et l'instrumentale repose sur des samples de soul, de jazz ou de funk.",
          "En France, c'est le socle des classiques : IAM avec « L'École du micro d'argent » en 1997, NTM, MC Solaar, puis toute la scène dite « à l'ancienne ». On le reconnaît à sa batterie sèche et régulière, et à des couplets longs où le texte passe au premier plan.",
        ],
      },
      {
        h2: "La trap",
        p: [
          "Venue du sud des États-Unis, la trap s'installe en France au début des années 2010 ; l'album « Or noir » de Kaaris, en 2013, en reste le repère le plus cité. Le tempo affiché tourne autour de 130 à 150 BPM, mais on le ressent deux fois plus lent, parce que la caisse claire ne tombe que sur le troisième temps.",
          "Trois éléments la trahissent tout de suite : une basse 808 très grave, des hi-hats qui partent en rafales, et des phrases courtes, répétées, avec beaucoup d'ad-libs.",
        ],
      },
      {
        h2: "La drill",
        p: [
          "Née à Chicago au début des années 2010, transformée à Londres, la drill arrive dans le rap français autour de 2019-2020. Gazo en devient la figure la plus visible avec la mixtape « Drill FR » en 2021.",
          "Le tempo est proche de celui de la trap, vers 140 BPM, mais la basse change tout : au lieu de tenir une note, la 808 glisse d'une note à l'autre. La batterie est syncopée, presque bancale, et l'ambiance sombre. Une fois ce glissement de basse repéré, on ne le confond plus.",
        ],
      },
      {
        h2: "Le cloud rap",
        p: [
          "Ici la rythmique s'efface derrière les nappes : des synthés flottants, beaucoup de réverbération, des voix traitées à l'autotune et des mélodies lentes. Le texte se chante autant qu'il se rappe.",
          "PNL en a fait un phénomène grand public avec « Le Monde Chico » en 2015 puis « Dans la légende » en 2016. Le signe distinctif : une impression d'espace, un morceau qui semble joué dans une pièce immense.",
        ],
      },
      {
        h2: "L'afro et le rap mélodique",
        p: [
          "Au milieu des années 2010, des rythmiques venues des musiques d'Afrique de l'Ouest et centrale entrent dans le rap français ; MHD popularise le terme « afro trap » en 2015-2016. La batterie rebondit, les percussions se multiplient et le refrain est fait pour être repris.",
          "Cette couleur irrigue ensuite une grande partie du rap chanté actuel, jusqu'à des projets comme « Mélo » de Tiakola en 2022. À l'oreille : un rythme qui donne envie de bouger plutôt que de hocher la tête.",
        ],
      },
      {
        h2: "La jersey",
        p: [
          "Dernière arrivée, héritée de la club music du New Jersey. On la reconnaît à sa grosse caisse qui frappe cinq fois par mesure sur un motif irrégulier, à un tempo rapide et à des samples hachés. Elle sert souvent pour un seul titre dans un projet, comme une parenthèse dansante.",
        ],
      },
      {
        h2: "Et le son de Marseille",
        p: [
          "Ce n'est pas un genre au sens strict, mais une couleur reconnaissable : des tempos rapides, des mélodies très directes, des influences électro et un usage assumé de l'autotune. Le succès de Jul depuis 2014 puis du collectif réuni sur « Bande organisée » en 2020 l'a imposée bien au-delà de la ville.",
        ],
      },
      {
        h2: "La méthode en trois questions",
        p: [
          "Pour classer un extrait en quelques secondes, pose-toi trois questions dans l'ordre. La batterie est-elle sèche et régulière (boom bap) ou hachée par des rafales de cymbales (trap, drill) ? La basse tient-elle la note (trap) ou glisse-t-elle (drill) ? La voix rappe-t-elle ou chante-t-elle (cloud, afro, mélodique) ? Ces trois réponses suffisent à réduire fortement la liste des artistes possibles — et donc à répondre plus vite.",
        ],
      },
    ],
    cta: { href: "/blindtest", label: "Choisir un thème par style" },
  },
  {
    slug: "reperes-rap-francais-par-decennie",
    title: "Rap français : les repères à connaître, décennie par décennie",
    description: "Des premiers albums des années 90 à l'ère du streaming : les disques et les tournants qui structurent trente-cinq ans de rap français, pour situer n'importe quel morceau.",
    kicker: "Histoire",
    date: "2026-12-19",
    minutes: 7,
    intro: "Situer un morceau dans le temps, c'est déjà la moitié de la réponse. Cette chronologie ne prétend pas tout citer : elle donne les points d'appui qui permettent de dater un son à l'oreille.",
    blocks: [
      {
        h2: "Les années 90 : l'installation",
        p: [
          "Le rap français sort des radios libres et des compilations pour devenir une affaire d'albums. MC Solaar publie « Qui sème le vent récolte le tempo » en 1991 puis « Prose combat » en 1994, et prouve qu'un rappeur peut toucher le grand public par l'écriture.",
          "Deux pôles se dessinent. À Marseille, IAM passe du succès populaire de « Je danse le mia » à « L'École du micro d'argent » en 1997, souvent cité comme le disque de référence de la décennie. En région parisienne, NTM enchaîne « Paris sous les bombes » en 1995 et « Suprême NTM » en 1998.",
          "À l'oreille, la période se reconnaît à ses samples, à sa batterie boom bap et à des couplets longs. La radio joue aussi un rôle décisif à partir de la seconde moitié des années 90, en donnant au genre une exposition quotidienne.",
        ],
      },
      {
        h2: "Les années 2000 : le durcissement et les ventes",
        p: [
          "Le duo Lunatic ouvre la décennie avec « Mauvais œil » en 2000, disque indépendant devenu une référence. Booba poursuit seul avec « Temps mort » en 2002 et installe une écriture faite d'images brèves, qui influencera durablement le genre.",
          "C'est aussi l'époque des très gros succès commerciaux : Rohff avec « La Fierté des nôtres » en 2004, Diam's avec « Dans ma bulle » en 2006, l'une des meilleures ventes de l'année tous genres confondus. Le son se fait plus synthétique, les refrains plus chantés, et les productions s'éloignent peu à peu du sample.",
        ],
      },
      {
        h2: "Les années 2010 : l'explosion des styles",
        p: [
          "La décennie commence avec le succès collectif de Sexion d'Assaut (« L'École des points vitaux », 2010) et l'arrivée d'Orelsan auprès d'un public très large avec « Le Chant des sirènes » en 2011.",
          "Puis les styles se multiplient. La trap s'impose avec « Or noir » de Kaaris en 2013. Jul démarre en 2014 un rythme de publication inédit. En 2015, Nekfeu sort « Feu » et PNL « Le Monde Chico », suivis en 2016 par « Dans la légende ». Le Belge Damso marque 2017 avec « Ipséité », la même année qu'Orelsan publie « La fête est finie », et SCH lance en 2018 la trilogie « JVLIVS ».",
          "Le changement le plus profond est invisible : l'écoute passe du disque au streaming. Les morceaux raccourcissent, les sorties s'enchaînent et le rap devient le genre le plus écouté en France.",
        ],
      },
      {
        h2: "Les années 2020 : l'ère du streaming",
        p: [
          "Les chiffres changent d'échelle. Ninho, révélé à la fin de la décennie précédente avec « Destin » en 2019, accumule les certifications. En 2020, le morceau collectif « Bande organisée » fait du rap marseillais un événement national.",
          "La drill s'installe avec Gazo et sa mixtape « Drill FR » en 2021, tandis que le rap mélodique et les influences afro gagnent encore du terrain, avec par exemple « Mélo » de Tiakola en 2022. Les collaborations entre scènes française, belge et suisse deviennent la norme, et un titre peut désormais percer d'abord sur les réseaux avant d'arriver en radio.",
        ],
      },
      {
        h2: "Comment dater un extrait à l'oreille",
        ul: [
          "Un sample de soul ou de jazz et une batterie sèche : très probablement avant 2005.",
          "Des synthés brillants et un refrain chanté par une voix invitée : plutôt la seconde moitié des années 2000.",
          "Une basse 808 et des hi-hats en rafales : après 2012.",
          "Une voix noyée dans l'autotune et la réverbération sur une prod lente : à partir de 2015.",
          "Une basse qui glisse et une batterie syncopée : après 2019.",
        ],
      },
      {
        h2: "Pour aller plus loin",
        p: [
          "Ces repères sont des points de départ, pas un palmarès : des dizaines d'artistes importants n'y figurent pas. Le meilleur moyen de compléter la carte reste d'écouter par période. Nos thèmes par décennie servent exactement à cela : une partie de dix manches fait entendre dix morceaux d'une même époque, et les erreurs montrent tout de suite quelles années il te reste à explorer.",
        ],
      },
    ],
    cta: { href: "/blindtest", label: "Jouer par décennie" },
  },
  {
    slug: "organiser-un-blind-test-rap",
    title: "Organiser un blind test rap à la maison : le guide complet",
    description: "Matériel, nombre de manches, équipes, choix des thèmes, gestion des niveaux : tout ce qu'il faut prévoir pour qu'un blind test rap fonctionne vraiment en soirée.",
    kicker: "Guide pratique",
    date: "2026-12-19",
    minutes: 6,
    intro: "Un blind test raté, c'est presque toujours la même histoire : un son qu'on entend mal, des manches trop longues et deux joueurs qui écrasent tout le monde. Tout cela se règle avant de lancer la première piste.",
    blocks: [
      {
        h2: "Le matériel : le son d'abord",
        p: [
          "L'image compte peu, le son compte énormément. Une enceinte Bluetooth correcte suffit pour six personnes ; au-delà, branche le téléviseur sur une barre de son ou une chaîne. Fais un essai avant l'arrivée des invités : dans une pièce pleine, il faut monter le volume d'un bon tiers par rapport à une pièce vide.",
          "Côté écran, une télévision avec un navigateur, un ordinateur relié en HDMI ou une tablette posée en évidence font l'affaire. Chaque joueur garde son téléphone, qui sert de manette. Vérifie aussi le Wi-Fi : quinze téléphones sur une box ancienne, cela se prépare, et le partage de connexion d'un forfait mobile dépanne très bien.",
        ],
      },
      {
        h2: "Le format : court et rythmé",
        p: [
          "La durée idéale d'une partie est de dix à quinze minutes. Dix manches, une pause, puis une revanche valent mieux qu'une seule partie de trente manches où l'attention retombe à mi-chemin. Prévois trois parties sur la soirée, chacune sur un thème différent, plutôt qu'un long tunnel.",
          "Annonce le barème à voix haute avant de commencer : un point pour le titre, un pour l'artiste, deux pour le featuring, et un bonus pour les plus rapides. Les contestations disparaissent quand la règle a été dite avant.",
        ],
      },
      {
        h2: "Individuel ou par équipes",
        p: [
          "Jusqu'à six ou sept joueurs, le chacun pour soi fonctionne bien. Au-delà, passe en équipes de deux ou trois : cela fait participer ceux qui connaissent moins le rap, parce qu'on reconnaît toujours quelque chose à plusieurs.",
          "Compose les équipes toi-même plutôt que de laisser les groupes se former. La bonne répartition mélange les âges : une personne qui a grandi avec le rap des années 2000 et une autre qui suit les sorties de la semaine couvrent à elles deux presque tout le répertoire.",
        ],
      },
      {
        h2: "Le choix des thèmes",
        p: [
          "C'est la décision qui pèse le plus. Commence toujours par un thème large — les classiques, les plus gros succès, un mélange de générations — pour que tout le monde marque des points dès la première partie. Garde les thèmes pointus, centrés sur un seul artiste ou sur les sorties récentes, pour la suite, quand le groupe est lancé.",
          "Si les niveaux sont très inégaux, deux réglages rétablissent l'équilibre : le mode facile, qui propose trois réponses, et les thèmes par décennie, qui donnent à chaque génération sa manche forte.",
        ],
      },
      {
        h2: "Le rôle de l'animateur",
        p: [
          "Quelqu'un doit tenir le rythme : lancer les manches, annoncer les scores, relancer quand la discussion s'éternise sur un morceau. L'animateur peut jouer lui aussi, puisque les extraits sont tirés au hasard et qu'il ne connaît pas les réponses à l'avance.",
          "Trois habitudes changent l'ambiance. Laisser l'extrait se terminer après la bonne réponse quand le morceau plaît. Annoncer le classement toutes les trois ou quatre manches, pas à chaque fois. Et garder le thème le plus ouvert pour la dernière partie, afin que tout le monde puisse encore revenir au score.",
        ],
      },
      {
        h2: "Les erreurs à éviter",
        ul: [
          "Lancer la partie avant d'avoir testé le son avec tout le monde dans la pièce.",
          "Choisir un thème que seule une personne maîtrise.",
          "Enchaîner plus de quinze manches sans pause.",
          "Laisser un téléphone à 5 % de batterie servir de manette : prévois une multiprise.",
          "Oublier les voisins : après 22 heures, baisse les basses plutôt que le volume général, ce sont elles qui traversent les murs.",
        ],
      },
      {
        h2: "La liste de vérification",
        p: [
          "La veille : choisir trois thèmes et vérifier que l'écran affiche bien le jeu. Une heure avant : tester le son, charger les téléphones, noter le code Wi-Fi sur un papier. Au moment de jouer : afficher le code du salon sur l'écran, laisser chacun le scanner, annoncer le barème, puis lancer. Le reste se fait tout seul.",
        ],
      },
    ],
    cta: { href: "/jouer?mode=party", label: "Préparer une soirée TV" },
  },
  {
    slug: "progresser-au-blind-test",
    title: "Progresser au blind test : huit méthodes pour reconnaître un morceau plus vite",
    description: "Écouter l'instrumentale avant la voix, repérer les signatures, travailler par époque : des méthodes concrètes pour gagner des secondes et des points au blind test rap.",
    kicker: "Conseils",
    date: "2026-12-19",
    minutes: 5,
    intro: "Les meilleurs joueurs ne connaissent pas forcément plus de morceaux que les autres. Ils écoutent autrement : ils cherchent des indices dans un ordre précis, et ils savent quand répondre.",
    blocks: [
      {
        h2: "1. Écoute la prod avant la voix",
        p: [
          "Les premières secondes d'un extrait sont souvent instrumentales. C'est là que se trouvent les indices les plus sûrs : un tempo, une couleur de basse, parfois la signature sonore du beatmaker. Prends l'habitude de te demander « quelle époque, quel style ? » avant même que le rappeur n'ouvre la bouche.",
        ],
      },
      {
        h2: "2. Apprends les signatures vocales",
        p: [
          "Chaque artiste a ses tics : une façon de lancer le couplet, un mot répété en fond, un rire, une intonation en fin de phrase. Ces ad-libs sont plus fiables que le timbre de voix, que l'autotune peut rendre très proche d'un artiste à l'autre. Quand tu rates un morceau, réécoute-le en cherchant uniquement ces détails.",
        ],
      },
      {
        h2: "3. Travaille par période, pas par artiste",
        p: [
          "Réviser la discographie d'un seul rappeur rapporte peu au blind test. Écouter une sélection de titres d'une même période rapporte beaucoup plus : tu apprends à reconnaître le son d'une époque, ce qui élimine d'un coup la majorité des réponses possibles.",
        ],
      },
      {
        h2: "4. Retiens les featurings en premier",
        p: [
          "L'invité rapporte deux points, autant que le titre et l'artiste réunis. Quand tu découvres un morceau, mémorise d'abord qui y figure : c'est l'information la plus rentable du jeu, et celle que la plupart des joueurs négligent.",
        ],
      },
      {
        h2: "5. Sers-toi de tes erreurs",
        p: [
          "À la fin de chaque manche, le titre et les artistes sont révélés. Ne passe pas à la suite sans regarder : note les deux ou trois titres qui t'ont échappé et réécoute-les une fois dans la journée. Une erreur revue le jour même ne se reproduit presque jamais.",
        ],
      },
      {
        h2: "6. Sache quand répondre",
        p: [
          "Le bonus de rapidité récompense la prise de risque, mais une réponse fausse ne rapporte rien. La bonne règle : en mode facile, réponds dès que tu hésites entre deux propositions seulement ; en mode difficile, écris d'abord l'élément dont tu es sûr, puis complète pendant que l'extrait continue.",
        ],
      },
      {
        h2: "7. Joue court et souvent",
        p: [
          "Dix minutes par jour valent mieux qu'une heure le dimanche. La mémoire musicale se construit par répétition espacée : revoir un morceau à quelques jours d'intervalle l'ancre bien mieux que de l'entendre cinq fois de suite. C'est tout l'intérêt de la série quotidienne et du défi de la semaine.",
        ],
      },
      {
        h2: "8. Élargis au-delà de tes goûts",
        p: [
          "Tout le monde a une zone faible : les années 90 pour les plus jeunes, les sorties récentes pour les autres, ou un style entier qu'on n'écoute jamais. C'est là que se trouvent les points les plus faciles à gagner. Une partie par semaine sur le thème que tu évites d'habitude fait progresser plus vite que dix parties sur ton thème préféré.",
        ],
      },
      {
        h2: "Un programme sur une semaine",
        ul: [
          "Lundi et mardi : le défi de la semaine, en mode facile puis en mode difficile.",
          "Mercredi : un thème par décennie que tu maîtrises mal.",
          "Jeudi : réécoute des morceaux manqués depuis lundi.",
          "Vendredi : les sorties récentes, le jour où elles arrivent.",
          "Week-end : une partie à plusieurs, pour jouer sous pression.",
        ],
      },
    ],
    cta: { href: "/blindtest/defi", label: "Jouer le défi de la semaine" },
  },
];

export function findArticle(slug: string): Article | undefined {
  return ARTICLES.find((a) => a.slug === slug);
}

export function articleWords(a: Article): number {
  return [a.intro, ...a.blocks.flatMap((b) => [b.h2 ?? "", ...(b.p ?? []), ...(b.ul ?? [])])].join(" ").split(/\s+/).length;
}

export const ARTICLES: Article[] = [...REDACTION, ...INDUSTRIE];

/** Guides « Industrie », dans l'ordre de lecture. */
export const INDUSTRIE_GUIDES = INDUSTRIE;

export function formatArticleDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
