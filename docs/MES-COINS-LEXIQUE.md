# Mes coins et Lexique

## Mes coins

Le catalogue de cryptos est **commun à tous les membres** et géré par l'administrateur (table
`coins`, 20 cryptos actives au maximum) : le collecteur relève les prix une seule fois pour tout le
monde, ce qui préserve le quota CoinGecko. Le prototype laissait chacun ajouter n'importe quelle
crypto par recherche ; ce n'est plus possible, volontairement.

Chacun peut en revanche **masquer** des cryptos du catalogue dans ses propres écrans :

- table `hidden_coins (user_id, coin_id)`, lisible et modifiable par son seul propriétaire (RLS) ;
  `user_id` est rempli par la base à partir de l'identité, on ne peut pas masquer au nom d'un autre ;
- le choix s'applique aux onglets **Prix**, **Signaux**, **Backtest** et à la liste des cryptos
  **achetables** du portefeuille ;
- une position déjà ouverte reste visible et vendable dans le portefeuille même si la crypto est
  masquée, et le portefeuille est valorisé avec tous les prix ;
- au moins une crypto doit rester affichée ; si tout est masqué (autre appareil), les écrans le disent
  et renvoient vers « Mes coins » ;
- si la lecture des préférences échoue, tout est affiché : mieux vaut trop de cryptos qu'un écran vide.

Pour ajouter une crypto au catalogue : insérer une ligne dans `coins` (SQL), voir
`docs/COLLECTEUR.md`.

## Lexique

Deux sections : **Indicateurs** (RSI, MACD, EMA, Golden Cross, Moyenne 200 jours, Backtest, Market Cap, Volume,
Signal)
et **Cryptos & familles** (7 familles, puis une fiche par crypto du catalogue). Les textes sont dans
`src/lib/lexicon.ts`.

- Les fiches viennent du prototype, sauf **TRON et Dogecoin**, rédigées pour cette version :
  dates et fondateurs sont à relire avant de s'y fier.
- Une crypto ajoutée au catalogue sans fiche affiche « Fiche détaillée non disponible » et un lien
  vers CoinGecko ; un test (`supabase/tests/lexicon.test.ts`) vérifie que chaque crypto du catalogue
  a une fiche, qu'une crypto retirée n'en a plus, et que chaque famille utilisée est décrite.
- Les familles sont affichées en texte (jamais par une couleur seule). Les couleurs par crypto du
  prototype sont abandonnées.
- La migration `20261201100000_hidden_coins.sql` range Tether dans une nouvelle famille
  « Stablecoins ».
- **Tether est retiré du catalogue** (migration `20261221100000_remove_tether.sql`) : stablecoin
  adossé au dollar, son prix en euros ne fait que suivre le cours EUR/USD et fausse la lecture des
  signaux. Sa fiche est supprimée ; la famille « Stablecoins » reste décrite dans le Lexique, comme
  notion générale.
