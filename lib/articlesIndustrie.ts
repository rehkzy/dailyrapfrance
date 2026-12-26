import type { Article } from "@/lib/articles";

/*
 * Les guides « Industrie » : comment l'argent circule dans la musique enregistrée et le spectacle, en France.
 * Explications générales, écrites par la rédaction à partir de sources publiques citées en bas de chaque guide
 * (CNM, ministère de la Culture, Adami, UPFI, Artcena, Code de la propriété intellectuelle). Ce ne sont pas des
 * conseils juridiques : les contrats se négocient au cas par cas et ne sont pas publics.
 */
const NOTE = "Explications générales, pas un conseil juridique : chaque contrat se négocie, et ceux des artistes ne sont pas publics. Les fourchettes de taux sont des ordres de grandeur.";
const CTA = { href: "/artistes", label: "Voir les fiches artistes" };
const DATE = "2026-12-26";

const CNM_FICHE = { label: "CNM, fiche pratique « L'artiste-interprète : droits, contrats et rémunérations »", url: "https://cnm.fr/wp-content/uploads/2026/04/Fiche-pratique_Lartiste-interprete-droits-contrats-et-remunerations.pdf" };
const CULTURE_GRM = { label: "Ministère de la Culture, « Rémunération minimale au titre du streaming »", url: "https://www.culture.gouv.fr/presse/communiques-de-presse/Remuneration-minimale-au-titre-du-streaming" };
const ADAMI_GRM = { label: "Adami, « Rémunération des artistes en streaming »", url: "https://www.adami.fr/remuneration-artistes-interpretes-en-streaming/" };
const TEMPO_CONTRATS = { label: "Tempo Formation, « Contrat d'artiste, licence ou distribution : lequel signer ? »", url: "https://www.tempoformation.com/contrat-artiste-licence-distribution-jean-pierre-dreau/" };
const TEMPO_ARTISTE = { label: "Tempo Formation, « Contrat d'artiste : redevances, avance, durée »", url: "https://www.tempoformation.com/contrat-artiste/" };
const TEMPO_LICENCE = { label: "Tempo Formation, « Contrat de licence musique »", url: "https://www.tempoformation.com/contrat-licence-musique/" };
const UPFI = { label: "UPFI, « Certifications »", url: "https://upfi.fr/certifications" };
const CNM_EXPORT = { label: "CNM, méthodologie des certifications export 2025", url: "https://cnm.fr/wp-content/uploads/2025/05/Certifications-Export-2025-_Methodologie_VF.pdf" };
const SACEM_DEP = { label: "Sacem, « Le partage des droits d'exécution publique »", url: "https://www.sacem.lu/download/752/partage-dep.pdf" };
const SACEM_DEPOT = { label: "Sacem, « Comment déposer une œuvre »", url: "https://www.sacem.lu/download/757/comment-deposer-une-oeuvre-a-la-sacem-.pdf" };
const CNM_TAXE = { label: "CNM, guide de la taxe sur les spectacles de musiques actuelles et de variétés", url: "https://cnm.fr/wp-content/uploads/2022/08/202207_GuideDeclarationTaxeSpectaclesCNM.pdf" };
const ARTCENA = { label: "Artcena, « Contrat de cession du droit d'exploitation d'un spectacle »", url: "https://www.artcena.fr/artcena-juridique/rubrique/contrats-de-diffusion/contrat-de-cession-du-droit-dexploitation-dun-spectacle" };
const CPI = { label: "Code de la propriété intellectuelle, articles L. 212-14, L. 214-1 et L. 311-7", url: "https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000006069414/" };

export const INDUSTRIE: Article[] = [
  {
    slug: "major-label-independant-distribution",
    title: "Major, label indépendant, distribution, autoproduit : qui fait quoi",
    description: "Ce que veulent dire « en major », « label associé à une major », « indépendant en distribution » et « autoproduit » sur les fiches artistes de DailyRapFrance.",
    kicker: "Industrie",
    date: DATE,
    minutes: 5,
    intro: "Sur chaque fiche artiste, une étiquette résume où il sort sa musique : en major, dans un label associé à une major, en indépendant distribué, ou en autoproduction. Voici ce que ces mots recouvrent, et ce qu'ils ne disent pas.",
    blocks: [
      {
        h2: "Trois métiers derrière un morceau",
        p: [
          "Pour qu'un titre arrive sur ton téléphone, trois métiers se succèdent. Le producteur finance l'enregistrement et en devient propriétaire : c'est lui qui détient le « master ». Le label s'occupe de le faire connaître : promotion, marketing, clips, relations avec les médias. Le distributeur le livre aux plateformes et aux magasins, et encaisse l'argent qu'elles reversent.",
          "Une même société peut faire les trois, ou un seul. C'est cette répartition qui change d'un artiste à l'autre, et c'est elle que nos étiquettes décrivent.",
        ],
      },
      {
        h2: "Les quatre situations",
        ul: [
          "En major : l'artiste sort sa musique sous une marque d'Universal, Sony ou Warner (Capitol, Columbia, Rec. 118…). La major réunit en général les trois métiers.",
          "Label associé à une major : la sortie est créditée à un label au nom propre (souvent celui de l'artiste ou de son entourage), rattaché à une major. Le crédit ne dit pas s'il s'agit d'une licence, d'une coproduction ou d'une filiale.",
          "Indépendant, en distribution : un label indépendant produit, et confie la livraison à un distributeur (Believe, Wagram, Idol, [PIAS]…) ou à la filiale de distribution d'une major (The Orchard, ADA, Virgin Music).",
          "Autoproduit : l'artiste finance et publie lui-même, par un service en ligne ouvert à tous.",
        ],
      },
      {
        h2: "Indépendant ne veut pas dire petit",
        p: [
          "Un artiste en distribution garde en principe la propriété de ses enregistrements et une part plus large des recettes, mais il paie lui-même la production et la promotion. Plusieurs des plus gros vendeurs du rap français fonctionnent ainsi, avec leur propre label.",
          "À l'inverse, être en major n'est pas un jugement de valeur : c'est un autre partage du risque. La major avance l'argent et prend une part plus grande en retour.",
        ],
      },
      {
        h2: "D'où viennent nos étiquettes, et leurs limites",
        p: [
          "Nous lisons les crédits des sorties : le label et la maison de disques ou le distributeur indiqués pour chaque titre certifié, datés par la sortie, complétés par le label affiché sur les dernières sorties. Nous en tirons le label actuel et les précédents.",
          "Ce sont des crédits, pas des contrats. Un crédit dit qui a sorti le disque ; il ne dit ni la durée de l'engagement, ni le partage des recettes, ni à qui appartient le master. Si une fiche te paraît fausse, écris-nous.",
        ],
      },
    ],
    note: NOTE,
    sources: [CNM_FICHE, TEMPO_CONTRATS],
    cta: CTA,
  },
  {
    slug: "contrat-artiste-licence-distribution",
    title: "Contrat d'artiste, licence, distribution : les trois contrats du disque",
    description: "Qui paie l'enregistrement, à qui appartient le master et qui touche quoi : les trois grands contrats de la musique enregistrée, expliqués simplement.",
    kicker: "Industrie",
    date: DATE,
    minutes: 6,
    intro: "Presque tous les accords entre un artiste et une maison de disques tiennent en trois modèles. La différence se résume à une question : qui a payé l'enregistrement ?",
    blocks: [
      {
        h2: "Le contrat d'artiste",
        p: [
          "Le label finance tout : studio, mixage, clips, promotion. En échange, il est propriétaire des enregistrements. L'artiste est payé de deux façons : un cachet, qui est un salaire pour les séances, puis des redevances, un pourcentage sur ce que rapporte la musique.",
          "C'est le contrat où l'artiste prend le moins de risque financier et où son pourcentage est le plus bas. Les professionnels citent des taux de l'ordre de 8 à 15 %.",
        ],
      },
      {
        h2: "Le contrat de licence",
        p: [
          "Ici, l'enregistrement est déjà payé, par l'artiste ou par sa propre structure. Celle-ci en confie l'exploitation à un label, le licencié, pour une durée limitée. Le licencié avance la fabrication et la promotion, et reverse une redevance plus élevée, souvent citée entre 20 et 30 %.",
          "À la fin de la licence, la structure de l'artiste récupère la pleine exploitation de ses enregistrements. C'est ce modèle qui se cache souvent derrière un « label associé à une major ».",
        ],
      },
      {
        h2: "Le contrat de distribution",
        p: [
          "La structure de l'artiste fait tout : production, promotion, fabrication. Le distributeur se contente de livrer la musique aux plateformes et aux magasins, et prend une commission. La plus grosse part des recettes revient à la structure de l'artiste, qui reste propriétaire de ses enregistrements sans limite de durée.",
          "C'est le modèle le plus rémunérateur par écoute, et celui où l'artiste porte tous les frais.",
        ],
      },
      {
        h2: "Ce qu'un contrat doit préciser",
        p: [
          "D'après le Centre national de la musique, un contrat doit détailler chaque droit cédé, prévoir une rémunération distincte pour chaque mode d'exploitation, et fixer les territoires et la durée. Un pourcentage seul ne dit donc pas grand-chose : il faut savoir sur quelle base il est calculé, pendant combien de temps, et ce qui en est déduit.",
        ],
      },
      {
        h2: "Pourquoi on ne peut pas dire ce que touche tel artiste",
        p: [
          "Ces contrats sont privés et négociés au cas par cas. Un artiste installé obtient des conditions sans rapport avec celles d'un débutant, et un même artiste peut avoir signé des contrats différents selon les projets. Les fourchettes ci-dessus sont des repères, pas des chiffres applicables à quelqu'un en particulier.",
        ],
      },
    ],
    note: NOTE,
    sources: [CNM_FICHE, TEMPO_CONTRATS, TEMPO_ARTISTE, TEMPO_LICENCE],
    cta: CTA,
  },
  {
    slug: "avance-recoupement",
    title: "L'avance : de l'argent tout de suite, à rembourser sur ses propres recettes",
    description: "Comment fonctionne l'avance versée à un artiste, ce que veut dire « recoupable », et pourquoi une grosse avance n'est pas un salaire.",
    kicker: "Industrie",
    date: DATE,
    minutes: 4,
    intro: "Quand un rappeur annonce une signature à plusieurs centaines de milliers d'euros, il parle presque toujours d'une avance. Ce n'est ni un cadeau ni un salaire : c'est une partie de ses futures recettes, versée d'avance.",
    blocks: [
      {
        h2: "Une avance sur ses propres redevances",
        p: [
          "L'avance est une somme que le label verse à la signature ou à la livraison d'un projet. Elle est ensuite « recoupée » : tant que les redevances de l'artiste n'ont pas atteint le montant de l'avance, il ne touche rien de plus. Une fois ce seuil dépassé, les redevances lui sont versées normalement.",
        ],
      },
      {
        h2: "Recoupable, pas remboursable",
        p: [
          "Si le projet ne marche pas, l'artiste ne rend pas l'avance : le label a pris ce risque. En revanche, le compte n'est pas effacé. Selon le contrat, le solde non recoupé peut être reporté sur le projet suivant.",
          "C'est ce qui explique qu'un artiste puisse vendre correctement et ne recevoir aucun versement pendant un moment : il est encore en train de recouper.",
        ],
      },
      {
        h2: "Un exemple simple",
        p: [
          "Prenons des chiffres inventés pour comprendre le mécanisme. Un artiste reçoit 50 000 € d'avance, avec une redevance de 12 %. Son album rapporte 300 000 € au label. Sa part est de 36 000 € : elle sert entièrement à recouper l'avance, et il reste 14 000 € à recouper. Si l'album rapporte 500 000 €, sa part est de 60 000 € : l'avance est recoupée et il touche 10 000 € de plus.",
          "Les frais que le contrat autorise à déduire (clips, promotion, tournage) peuvent s'ajouter au compte à recouper. C'est un des points les plus négociés.",
        ],
      },
      {
        h2: "Un minimum prévu par un accord national",
        p: [
          "Depuis un accord signé le 12 mai 2022 entre artistes et producteurs, rendu obligatoire le 1er juillet 2022, une avance minimale est due pour chaque album inédit exploité en streaming : 1 000 € bruts, ou 500 € quand le producteur est une très petite entreprise. C'est un plancher, très loin des montants négociés par les artistes connus.",
        ],
      },
    ],
    note: NOTE,
    sources: [CNM_FICHE, CULTURE_GRM, TEMPO_ARTISTE],
    cta: CTA,
  },
  {
    slug: "streaming-combien-ca-rapporte",
    title: "Streaming : où va l'argent d'une écoute",
    description: "Le trajet de l'argent entre ton abonnement et l'artiste : plateforme, distributeur, label, puis artiste, avec les taux minimums prévus en France.",
    kicker: "Industrie",
    date: DATE,
    minutes: 5,
    intro: "Il n'existe pas de tarif fixe « par stream ». L'argent d'une écoute traverse plusieurs mains avant d'arriver à l'artiste, et la part qui lui reste dépend surtout de son contrat.",
    blocks: [
      {
        h2: "Le trajet de l'argent",
        ul: [
          "Les abonnés et les annonceurs paient la plateforme.",
          "La plateforme en reverse une partie aux ayants droit : d'un côté les producteurs, via leur distributeur ; de l'autre les auteurs et compositeurs, via leur société de gestion.",
          "Le distributeur prend sa commission et reverse le reste au producteur (le label, ou la structure de l'artiste).",
          "Le producteur reverse à l'artiste la part prévue par son contrat.",
        ],
      },
      {
        h2: "Pourquoi le montant par écoute change tout le temps",
        p: [
          "La somme à partager dépend du nombre d'abonnés, du pays, et du type de compte : une écoute sur un compte gratuit rapporte moins qu'une écoute sur un compte payant. Le montant par écoute varie donc d'un mois à l'autre et d'une plateforme à l'autre. Les chiffres « au centime près » qui circulent sont des moyennes.",
        ],
      },
      {
        h2: "Les taux minimums en France",
        p: [
          "L'accord du 12 mai 2022 fixe la part minimale que le producteur doit reverser à l'artiste principal sur les revenus du streaming. Elle va de 10 à 13 % en contrat d'artiste, selon que le producteur distribue lui-même ses enregistrements ou non et selon les abattements qu'il applique, et elle est de 28 % quand le producteur a confié l'enregistrement en licence à une autre société.",
          "Ce sont des planchers. L'accord ne s'applique pas aux enregistrements antérieurs au 1er juillet 2022, et il prévoit aussi des compléments pour les musiciens payés au cachet quand un titre franchit certains paliers d'écoutes.",
        ],
      },
      {
        h2: "L'artiste en distribution touche plus par écoute",
        p: [
          "Un artiste qui possède ses enregistrements et passe par un distributeur garde la plus grande part de ce que versent les plateformes, une fois la commission déduite. Mais il a payé lui-même la production et la promotion : pour savoir s'il gagne mieux sa vie, il faut retirer ces frais.",
        ],
      },
      {
        h2: "Une écoute paie aussi l'auteur",
        p: [
          "Ce trajet ne concerne que l'enregistrement. Les paroles et la musique sont rémunérées à part : la plateforme verse des droits d'auteur à la société de gestion, qui les répartit entre auteurs, compositeurs et éditeurs. Un rappeur qui écrit ses textes touche donc deux fois, à deux titres différents.",
        ],
      },
    ],
    note: NOTE,
    sources: [CNM_FICHE, CULTURE_GRM, ADAMI_GRM, CPI],
    cta: CTA,
  },
  {
    slug: "edition-droits-auteur-sacem",
    title: "Édition et droits d'auteur : ce que rapportent les paroles et la musique",
    description: "Auteur, compositeur, éditeur : qui est qui, comment la Sacem partage les droits, et pourquoi le beatmaker est payé comme compositeur.",
    kicker: "Industrie",
    date: DATE,
    minutes: 5,
    intro: "Un morceau, ce sont deux choses distinctes : une œuvre (des paroles et une musique) et un enregistrement de cette œuvre. Les droits d'auteur rémunèrent la première, et ils suivent leur propre circuit.",
    blocks: [
      {
        h2: "Trois rôles",
        ul: [
          "L'auteur écrit les paroles.",
          "Le compositeur écrit la musique. Dans le rap, c'est le plus souvent le beatmaker.",
          "L'éditeur est une société chargée de faire vivre l'œuvre : la déclarer, la placer, suivre les droits. En échange, il reçoit une part des droits d'auteur. Un artiste peut ne pas avoir d'éditeur, ou créer sa propre société d'édition.",
        ],
      },
      {
        h2: "Deux sortes de droits",
        p: [
          "La Sacem distingue deux droits. Le droit d'exécution publique est perçu quand l'œuvre est diffusée : radio, télévision, concerts, lieux publics. Le droit de reproduction mécanique est perçu quand elle est fixée sur un support ou mise à disposition en ligne. Le streaming relève des deux à la fois.",
        ],
      },
      {
        h2: "Comment se fait le partage",
        p: [
          "Au moment de déclarer une œuvre, ses créateurs indiquent la part de chacun pour les droits de reproduction ; le total doit faire 100 %. Pour les droits d'exécution publique, le partage a longtemps été fixé par les statuts de la Sacem, à égalité entre auteurs et compositeurs. Depuis le 1er janvier 2019, les créateurs peuvent choisir d'appliquer le même partage que celui convenu pour la reproduction.",
          "Dans le rap, où un titre réunit souvent plusieurs beatmakers et plusieurs auteurs, ce partage se négocie morceau par morceau.",
        ],
      },
      {
        h2: "Pourquoi c'est un revenu à part",
        p: [
          "Les droits d'auteur sont versés directement aux créateurs par la Sacem, quatre fois par an. Ils ne passent pas par le label et ne servent pas à recouper l'avance du contrat d'enregistrement. Un artiste qui n'a pas encore recoupé son avance touche quand même ses droits d'auteur.",
          "C'est aussi ce qui fait vivre ceux qu'on ne voit pas : un auteur ou un compositeur touche des droits sur un tube qu'il n'interprète pas.",
        ],
      },
    ],
    note: NOTE,
    sources: [SACEM_DEP, SACEM_DEPOT, CNM_FICHE],
    cta: CTA,
  },
  {
    slug: "masters",
    title: "Les masters : pourquoi tout le monde veut les posséder",
    description: "Ce qu'est un master, qui en est propriétaire selon le contrat, combien de temps durent les droits, et ce que change le fait de les garder.",
    kicker: "Industrie",
    date: DATE,
    minutes: 4,
    intro: "« Récupérer ses masters » revient souvent dans les interviews. Le master, c'est l'enregistrement original d'un titre, et celui qui le possède décide de son exploitation et encaisse ce qu'il rapporte.",
    blocks: [
      {
        h2: "Le master n'est pas la chanson",
        p: [
          "La chanson, paroles et musique, appartient à ses auteurs. Le master est une chose différente : c'est l'enregistrement précis qui a été publié. Reprendre une chanson demande l'accord de ses auteurs ; utiliser un enregistrement existant, dans une publicité ou un sample, demande en plus l'accord du propriétaire du master.",
        ],
      },
      {
        h2: "Qui le possède",
        ul: [
          "En contrat d'artiste, le label a payé l'enregistrement : le master est à lui.",
          "En licence, il reste à la structure de l'artiste, qui en confie l'exploitation pour une durée limitée.",
          "En distribution ou en autoproduction, il reste à l'artiste.",
        ],
      },
      {
        h2: "Des droits qui durent des décennies",
        p: [
          "D'après le Centre national de la musique, les droits sur un enregistrement publié durent 70 ans à compter du 1er janvier qui suit sa mise à disposition. Un titre sorti aujourd'hui peut donc rapporter longtemps après la fin d'une carrière : c'est ce qui donne sa valeur à un catalogue.",
        ],
      },
      {
        h2: "Ce que ça change concrètement",
        p: [
          "Le propriétaire du master décide des rééditions, des compilations, des autorisations pour un film ou une publicité, et il touche la part « producteur » des droits liés à la diffusion. Il peut aussi vendre son catalogue. Un artiste qui ne possède pas ses masters continue de toucher ses redevances, mais ne décide pas de tout cela.",
          "C'est la raison pour laquelle beaucoup d'artistes créent leur propre label, quitte à signer ensuite une licence ou un contrat de distribution.",
        ],
      },
    ],
    note: NOTE,
    sources: [CNM_FICHE, TEMPO_LICENCE],
    cta: CTA,
  },
  {
    slug: "droits-voisins-radio-copie-privee",
    title: "Radio, bars, copie privée : les droits qui tombent sans contrat",
    description: "Rémunération équitable et copie privée : deux revenus prévus par la loi pour les artistes et les producteurs, et les organismes qui les répartissent.",
    kicker: "Industrie",
    date: DATE,
    minutes: 4,
    intro: "Quand un titre passe à la radio, dans un magasin ou un bar, personne ne demande l'autorisation de l'artiste. En contrepartie, la loi prévoit une rémunération. On parle de droits voisins du droit d'auteur.",
    blocks: [
      {
        h2: "La rémunération équitable",
        p: [
          "Les radios, les télévisions et les lieux sonorisés paient une redevance pour diffuser de la musique enregistrée. Elle est collectée par la SPRE. Le Code de la propriété intellectuelle prévoit qu'elle est partagée par moitié entre les artistes-interprètes et les producteurs.",
        ],
      },
      {
        h2: "La copie privée",
        p: [
          "Une petite somme est incluse dans le prix des téléphones, disques durs et autres supports qui permettent de copier des œuvres. Elle est collectée par Copie France. Les trois quarts sont répartis entre les ayants droit ; le quart restant finance des actions culturelles : aide à la création, à la diffusion et à la formation.",
          "Pour la copie d'enregistrements sonores, la loi attribue la moitié aux auteurs, un quart aux artistes-interprètes et un quart aux producteurs.",
        ],
      },
      {
        h2: "Qui reverse à qui",
        ul: [
          "Adami : les artistes dont le nom figure sur le disque.",
          "Spedidam : l'ensemble des artistes-interprètes, y compris les musiciens d'accompagnement.",
          "SCPP et SPPF : les producteurs, donc les labels et les artistes qui possèdent leurs enregistrements.",
          "Sacem : les auteurs, compositeurs et éditeurs.",
        ],
      },
      {
        h2: "Pourquoi ça compte pour un rappeur",
        p: [
          "Ces sommes sont versées directement par les organismes, sans passer par le label : elles ne servent pas à recouper une avance. Et un artiste qui possède ses masters touche les deux parts, celle de l'interprète et celle du producteur. C'est un argument de plus en faveur de l'indépendance pour ceux qui passent beaucoup en radio.",
        ],
      },
    ],
    note: NOTE,
    sources: [CNM_FICHE, CPI],
    cta: CTA,
  },
  {
    slug: "concerts-tournee",
    title: "Concerts : comment un artiste est payé sur scène",
    description: "Cachet, contrat de cession, taxe sur les spectacles, droits d'auteur : ce qui se passe derrière un billet de concert.",
    kicker: "Industrie",
    date: DATE,
    minutes: 4,
    intro: "Pour beaucoup d'artistes, la scène rapporte plus que les écoutes. Mais un billet de concert se partage lui aussi entre plusieurs acteurs avant d'arriver à celui qui est sur scène.",
    blocks: [
      {
        h2: "Sur scène, l'artiste est salarié",
        p: [
          "En France, toute personne payée pour interpréter un spectacle est présumée salariée. L'artiste reçoit un cachet, soumis aux cotisations sociales, de la part de son producteur de spectacles. Le contrat doit être écrit et signé avant la représentation.",
        ],
      },
      {
        h2: "Le contrat de cession",
        p: [
          "Le plus souvent, le producteur de la tournée vend le spectacle « clés en main » à l'organisateur : une salle, un festival. C'est le contrat de cession. L'organisateur paie un prix fixe, fournit le lieu en ordre de marche et encaisse la billetterie ; le producteur, lui, paie l'artiste et son équipe.",
          "Dans une coréalisation, à l'inverse, le producteur est payé par une part de la recette de billetterie : il gagne plus si la salle est pleine, moins si elle ne l'est pas.",
        ],
      },
      {
        h2: "Ce qui est prélevé sur un billet",
        ul: [
          "La TVA.",
          "La taxe sur les spectacles de musiques actuelles et de variétés, de 3,5 % de la recette de billetterie hors taxes, versée au Centre national de la musique. Elle finance des aides au secteur.",
          "Les droits d'auteur, versés à la Sacem pour les œuvres jouées, puis répartis à leurs auteurs et compositeurs.",
        ],
      },
      {
        h2: "Le reste : produits dérivés et marques",
        p: [
          "Autour de la scène viennent les produits dérivés, les partenariats avec des marques et l'utilisation de titres dans des films, des séries ou des publicités. Certains contrats, dits à 360 degrés, prévoient que le label touche aussi une part de ces revenus, en échange de son investissement. C'est un point à vérifier avant de signer.",
        ],
      },
    ],
    note: NOTE,
    sources: [CNM_FICHE, ARTCENA, CNM_TAXE],
    cta: CTA,
  },
  {
    slug: "certifications-or-platine-diamant",
    title: "Disque d'or, de platine, de diamant : comment ça se compte",
    description: "Les seuils des certifications en France pour les singles et les albums, la conversion des écoutes en ventes, et comment lire les chiffres des fiches artistes.",
    kicker: "Industrie",
    date: DATE,
    minutes: 4,
    intro: "Les fiches artistes affichent leurs certifications. Voici les seuils à atteindre, la façon dont les écoutes sont converties, et la différence entre nos deux façons de compter.",
    blocks: [
      {
        h2: "Les seuils pour un single",
        ul: [
          "Or : 15 millions d'équivalents streams.",
          "Platine : 30 millions.",
          "Diamant : 50 millions.",
        ],
      },
      {
        h2: "Les seuils pour un album",
        ul: [
          "Or : 50 000 équivalents ventes.",
          "Platine : 100 000, double platine : 200 000, triple platine : 300 000.",
          "Diamant : 500 000.",
        ],
      },
      {
        h2: "Comment une écoute devient une vente",
        p: [
          "Pour un album, les écoutes de tous ses titres sont additionnées, puis on retire la moitié des écoutes du titre le plus écouté, pour qu'un seul tube ne certifie pas tout un album. Le total est ensuite converti sur la base de 1 500 écoutes pour une vente, et s'ajoute aux ventes physiques et aux téléchargements.",
          "Depuis 2016, les certifications sont décernées automatiquement chaque semaine, dès que le seuil est franchi.",
        ],
      },
      {
        h2: "Un titre peut être certifié plusieurs fois",
        p: [
          "Un single passe or, puis platine, puis diamant à mesure qu'il cumule des écoutes, parfois des années après sa sortie. C'est pourquoi d'anciens titres apparaissent encore dans les certifications de l'année.",
        ],
      },
      {
        h2: "Comment lire nos chiffres",
        p: [
          "Quand la fiche indique une période, par exemple « 2025–2026 », nous comptons chaque certification constatée sur cette période : un titre passé or puis platine compte deux fois. Ce n'est pas le total d'une carrière.",
          "Quand la fiche indique « depuis » une année, nous avons la carrière entière de l'artiste : chaque titre compte alors une seule fois, à son plus haut niveau. Dans les deux cas, singles et albums sont comptés à part, et les titres en featuring sont inclus.",
        ],
      },
    ],
    note: "Les seuils sont ceux en vigueur depuis 2018. Nos compteurs viennent des constats publiés par le SNEP.",
    sources: [UPFI, CNM_EXPORT],
    cta: CTA,
  },
];
