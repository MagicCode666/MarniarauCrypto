// Contenu du Lexique : indicateurs, familles de cryptos et fiches par crypto. Textes repris du
// prototype ; les fiches TRON et Dogecoin, le Golden Cross et le Backtest sont nouveaux.
// Textes éducatifs écrits à la main : à relire avant de s'y fier (dates et fondateurs surtout).

export type Term = {
  term: string
  fullName: string
  definition: string
  points: string[]
  limit: string
}

export const TERMS: Term[] = [
  {
    term: 'RSI',
    fullName: 'Relative Strength Index',
    definition:
      'Indicateur de momentum qui mesure la vitesse et l’amplitude des variations de prix sur 14 jours. Il oscille entre 0 et 100.',
    points: [
      'RSI < 30 → zone de survente : l’actif a baissé rapidement, un rebond est possible.',
      'RSI > 70 → zone de surachat : l’actif a monté rapidement, une correction est possible.',
      'Entre 30 et 70 → zone neutre, pas de signal clair.',
    ],
    limit:
      'Le RSI peut rester longtemps en zone extrême lors de tendances fortes. Ce n’est pas un oracle.',
  },
  {
    term: 'MACD',
    fullName: 'Moving Average Convergence Divergence',
    definition:
      'Indicateur de tendance calculant la différence entre deux moyennes mobiles exponentielles : courte (12 j) et longue (26 j).',
    points: [
      'MACD positif → la moyenne courte dépasse la longue : tendance haussière à court terme.',
      'MACD négatif → tendance baissière à court terme.',
      'Croisement MACD / ligne de signal (EMA 9 j) : signal d’entrée ou de sortie classique.',
    ],
    limit:
      'Le MACD est un indicateur retardé : il confirme les tendances plutôt qu’il ne les anticipe.',
  },
  {
    term: 'EMA',
    fullName: 'Exponential Moving Average — moyenne mobile exponentielle',
    definition:
      'Moyenne des prix sur une période donnée qui accorde plus de poids aux données récentes. Plus réactive qu’une moyenne simple.',
    points: [
      'EMA 12 j : réagit vite aux variations de prix.',
      'EMA 26 j : plus lisse, représente la tendance de fond.',
      'Utilisée dans le calcul du MACD (EMA 12 j − EMA 26 j) et dans le Golden Cross.',
    ],
    limit: 'Plus réactive = plus sensible aux faux signaux sur les marchés très volatils.',
  },
  {
    term: 'Golden Cross',
    fullName: 'Croisement de moyennes mobiles (EMA 20 / EMA 50)',
    definition:
      'Stratégie de tendance : on compare une moyenne mobile courte (20 jours) à une longue (50 jours).',
    points: [
      'La courte passe au-dessus de la longue → la tendance se retourne à la hausse : achat.',
      'La courte repasse sous la longue → la tendance se retourne à la baisse : vente.',
      'Utilisée dans l’onglet Backtest pour rejouer la stratégie sur le passé.',
    ],
    limit:
      'Le croisement arrive après le mouvement : on achète souvent déjà haut et on vend déjà bas.',
  },
  {
    term: 'Moyenne 200 jours',
    fullName: 'Moyenne mobile simple sur 200 jours — tendance de fond',
    definition:
      'Moyenne des 200 dernières clôtures (environ 7 mois). C’est la ligne de tendance la plus suivie des marchés : assez longue pour ignorer les rebonds de quelques semaines, assez courte pour changer de camp au fil d’un cycle.',
    points: [
      'Prix au-dessus → tendance de fond haussière.',
      'Prix en dessous → tendance de fond baissière.',
      'Le sens de la moyenne sur un mois dit si la tendance s’installe ou s’essouffle.',
      'Dans l’onglet Signaux, elle sert de contexte : elle n’entre pas dans le score.',
    ],
    limit:
      'Très lente : elle confirme une tendance longtemps après son début, et 200 jours n’a rien de magique (150 ou 250 donneraient un résultat proche).',
  },
  {
    term: 'Backtest',
    fullName: 'Test d’une stratégie sur le passé',
    definition:
      'Rejoue une stratégie sur les prix passés pour voir ce qu’elle aurait donné, avec de l’argent fictif et des frais.',
    points: [
      'Rendement : gain ou perte en % par rapport au capital de départ.',
      '« Acheter et garder » : la référence, on achète au début et on ne touche plus à rien.',
      'Baisse maximale : la plus forte perte depuis un sommet, pour mesurer le risque subi en route.',
    ],
    limit:
      'Le passé ne garantit rien : une stratégie peut très bien marcher hier et échouer demain.',
  },
  {
    term: 'Market Cap',
    fullName: 'Capitalisation boursière',
    definition:
      'Valeur totale d’une crypto en circulation. Calculée en multipliant le prix par le nombre de tokens en circulation.',
    points: [
      'Grande market cap (BTC, ETH) → actif plus stable et plus liquide.',
      'Petite market cap → potentiel de croissance plus élevé, mais risque plus fort.',
      'Permet de comparer la taille relative des cryptos entre elles.',
    ],
    limit:
      'La market cap ne reflète pas la valeur intrinsèque : elle peut être gonflée par la spéculation.',
  },
  {
    term: 'Volume',
    fullName: 'Volume de transactions sur 24 h',
    definition:
      'Montant total échangé sur une crypto en 24 heures, exprimé en euros dans cette application.',
    points: [
      'Volume élevé lors d’une hausse → mouvement potentiellement fiable.',
      'Volume faible lors d’une hausse → mouvement peu convaincant, peut être éphémère.',
      'Forte baisse avec gros volume → pression vendeuse significative.',
    ],
    limit:
      'Un volume élevé seul ne suffit pas à valider un signal. À croiser avec d’autres indicateurs.',
  },
  {
    term: 'Signal',
    fullName: 'Signal composite éducatif',
    definition:
      'Score calculé en combinant RSI, MACD et variation 24 h pour donner une orientation globale. C’est un outil pédagogique, pas une recommandation d’investissement.',
    points: [
      'RSI < 30 : +2 pts | RSI < 45 : +1 pt | RSI > 55 : −1 pt | RSI > 70 : −2 pts',
      'MACD > 0 : +1 pt | MACD < 0 : −1 pt',
      'Variation 24 h > +5 % : +1 pt | < −5 % : −1 pt',
      'Score ≥ 3 → fort signal haussier | ≥ 1 → haussier | ≤ −1 → baissier | ≤ −3 → fort baissier',
    ],
    limit:
      'Ce signal simplifie une réalité complexe. Les marchés crypto sont imprévisibles. Ne jamais investir sur la seule base de ces indicateurs.',
  },
]

export type Family = { name: string; subtitle: string; description: string; examples: string }

export const FAMILIES: Family[] = [
  {
    name: 'Réserve de valeur',
    subtitle: 'or numérique',
    description:
      'Cryptos conçues pour stocker de la valeur dans le temps, comme l’or. Peu de fonctionnalités, mais confiance maximale.',
    examples: 'Bitcoin',
  },
  {
    name: 'Smart contracts',
    subtitle: 'infrastructure',
    description:
      'Plateformes qui permettent d’exécuter des programmes décentralisés (DeFi, NFT, DAO). C’est la couche sur laquelle se construisent la plupart des autres projets.',
    examples: 'Ethereum, Solana, Cardano',
  },
  {
    name: 'Paiement & transfert',
    subtitle: '',
    description:
      'Cryptos optimisées pour envoyer de l’argent rapidement et à faible coût, souvent en concurrence avec les systèmes bancaires.',
    examples: 'XRP, Litecoin, Stellar',
  },
  {
    name: 'Exchange tokens',
    subtitle: 'jetons de plateforme',
    description:
      'Tokens émis par des plateformes d’échange. Donnent des réductions de frais et d’autres avantages sur la plateforme émettrice.',
    examples: 'BNB (Binance), OKB (OKX)',
  },
  {
    name: 'DeFi',
    subtitle: 'finance décentralisée',
    description:
      'Protocoles qui reproduisent des services financiers (prêts, échanges, épargne) sans banque ni intermédiaire.',
    examples: 'Uniswap, Aave, Chainlink',
  },
  {
    name: 'Memecoins',
    subtitle: 'spéculatif',
    description:
      'Cryptos nées d’un mème ou d’une blague, sans utilité technique réelle. Extrêmement volatiles, portées par la communauté et les réseaux sociaux.',
    examples: 'Dogecoin, Shiba Inu',
  },
  {
    name: 'Stablecoins',
    subtitle: 'prix stable',
    description:
      'Cryptos dont le prix vise à rester fixe (le plus souvent 1 dollar), adossées à des réserves. Elles servent de monnaie de référence entre deux investissements. Leur risque : que la parité se rompe.',
    examples: 'Tether (USDT), USD Coin (USDC)',
  },
]

export type Profile = {
  created: number
  founders: string
  idea: string
  strength: string
  risk: string
  btcCorrelation: string
}

/** Fiches par identifiant CoinGecko. Une crypto absente affiche un lien vers CoinGecko. */
export const PROFILES: Record<string, Profile> = {
  bitcoin: {
    created: 2009,
    founders: 'Satoshi Nakamoto (anonyme)',
    idea: 'Première cryptomonnaie. Un système de paiement électronique pair-à-pair sans banque centrale. Quantité limitée à 21 millions.',
    strength: 'La plus reconnue, la plus sécurisée, la plus liquide.',
    risk: 'Très énergivore, lente pour les transactions, très suivie par les régulateurs.',
    btcCorrelation: '— (c’est la référence)',
  },
  ethereum: {
    created: 2015,
    founders: 'Vitalik Buterin',
    idea: 'Plateforme programmable qui permet de créer des applications décentralisées. La majorité des projets DeFi et NFT tournent dessus.',
    strength: 'Écosystème le plus développé, passage réussi au Proof of Stake.',
    risk: 'Frais de transaction élevés en période de congestion, forte concurrence des autres Layer 1.',
    btcCorrelation: 'Forte',
  },
  solana: {
    created: 2020,
    founders: 'Anatoly Yakovenko',
    idea: 'Blockchain très rapide (~65 000 transactions/seconde) et peu chère, conçue pour rivaliser avec Ethereum sur la vitesse.',
    strength: 'Rapidité et frais très bas, écosystème en forte croissance.',
    risk: 'A subi plusieurs pannes réseau, plus centralisée qu’Ethereum, projet plus jeune donc moins éprouvé.',
    btcCorrelation: 'Forte',
  },
  binancecoin: {
    created: 2017,
    founders: 'Changpeng Zhao (CZ) / Binance',
    idea: 'Token natif de Binance, la plus grande plateforme d’échange au monde. Donne des réductions de frais et alimente la BNB Chain.',
    strength: 'Très liquide, soutenu par l’écosystème Binance.',
    risk: 'Très dépendant de la santé de Binance et de son fondateur, risque réglementaire élevé.',
    btcCorrelation: 'Forte',
  },
  ripple: {
    created: 2012,
    founders: 'Ripple Labs (Brad Garlinghouse)',
    idea: 'Conçu pour les transferts interbancaires internationaux, ultra-rapide et quasi gratuit. Utilisé par des banques dans certains pays.',
    strength: 'Transactions en 3-5 secondes, partenariats institutionnels.',
    risk: 'Long conflit juridique avec la SEC américaine, projet relativement centralisé autour de Ripple Labs.',
    btcCorrelation: 'Modérée',
  },
  cardano: {
    created: 2017,
    founders: 'Charles Hoskinson (co-fondateur d’Ethereum)',
    idea: 'Blockchain construite sur une base académique et relue par des pairs. Priorité à la sécurité et à la rigueur scientifique sur la vitesse de déploiement.',
    strength: 'Approche rigoureuse, consommation énergétique très faible.',
    risk: 'Développement lent, écosystème encore limité comparé à Ethereum ou Solana.',
    btcCorrelation: 'Forte',
  },
  tron: {
    created: 2017,
    founders: 'Justin Sun',
    idea: 'Blockchain de smart contracts, aujourd’hui surtout utilisée pour envoyer des stablecoins (notamment l’USDT) à très bas coût.',
    strength: 'Frais très faibles, énorme volume de transferts de stablecoins.',
    risk: 'Très liée à son fondateur, plus centralisée que ses concurrentes, exposée aux décisions des régulateurs.',
    btcCorrelation: 'Modérée',
  },
  dogecoin: {
    created: 2013,
    founders: 'Billy Markus et Jackson Palmer',
    idea: 'Créée au départ comme une blague autour du mème du chien Shiba Inu, devenue une cryptomonnaie de communauté utilisée pour les pourboires et les paiements.',
    strength: 'Très connue, communauté fidèle, frais faibles, plus de dix ans d’existence.',
    risk: 'Extrêmement volatile, portée par la hype et par quelques personnalités, quantité de pièces illimitée.',
    btcCorrelation: 'Forte',
  },
}
