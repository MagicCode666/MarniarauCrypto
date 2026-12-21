# Indicateurs et signaux

Outil éducatif : les signaux ne sont pas des conseils financiers. Les calculs sont faits dans
l'application (`src/lib/indicators.ts`), sur les **clôtures quotidiennes** lues dans `price_history`
(240 jours chargés). La clôture du jour est le dernier prix relevé par le collecteur : le signal peut
donc évoluer au fil de la journée.

## Indicateurs

- **RSI 14 jours**, méthode de Wilder, arrondi à 2 décimales. Non défini si le prix n'a pas bougé.
- **MACD 12 / 26 / 9** : moyennes mobiles exponentielles initialisées avec la moyenne simple des N
  premiers jours. Le MACD n'est **pas arrondi** : un arrondi à 4 décimales annulerait le signe du MACD
  des cryptos à très petit prix.
- Il faut **26 clôtures** pour le MACD (donc pour le signal) et 34 pour sa ligne de signal et son
  histogramme. En dessous, l'écran affiche « Données insuffisantes » : aucun signal n'est inventé.

## Score composite (règles du prototype)

| Critère               | Points |
| --------------------- | ------ |
| RSI < 30              | +2     |
| 30 ≤ RSI < 45         | +1     |
| 45 ≤ RSI ≤ 55         | 0      |
| 55 < RSI ≤ 70         | −1     |
| RSI > 70              | −2     |
| MACD > 0              | +1     |
| MACD < 0              | −1     |
| variation 24 h > +5 % | +1     |
| variation 24 h < −5 % | −1     |

| Score   | Signal                  |
| ------- | ----------------------- |
| ≥ 3     | ▲▲ Fort signal haussier |
| 1 à 2   | ▲ Signal haussier       |
| 0       | ─ Neutre                |
| −1 à −2 | ▼ Signal baissier       |
| ≤ −3    | ▼▼ Fort signal baissier |

La modale d'un signal détaille chaque ligne du score avec les valeurs réelles.

## Tendance de fond (moyenne 200 jours)

Contexte affiché **à côté** du score, qui n'en fait pas partie (`src/lib/trend.ts`) :

- **moyenne mobile simple des 200 dernières clôtures** ; le prix est « au-dessus », « en dessous »
  ou « sur » sa moyenne, avec l'écart en % ;
- **sens de la moyenne sur 30 jours** (en hausse, en baisse ou stable), avec sa variation en % ;
- colonne « Tendance » triable dans l'onglet Signaux (tri sur l'écart), bloc « Tendance de fond »
  dans la modale ; « Pas encore assez d'historique » sous 200 clôtures, sens absent sous 230.

Pourquoi 200 jours et pas un an : c'est la référence la plus suivie des marchés ; une moyenne sur
365 jours réagit bien plus tard aux retournements ; et l'historique stocké s'arrête à 365 jours (limite
gratuite de CoinGecko), donc une moyenne sur un an ne serait calculable que pour le dernier jour,
sans aucun recul pour « Ce signal par le passé ».

Pourquoi elle n'entre pas dans le score : trop peu de recul pour la doser, et la mélanger au score
cacherait l'information au lieu de la montrer.

## Ce signal par le passé

La modale d'un signal montre ce qu'a fait le prix après chaque niveau, sur les 365 derniers jours
(`src/lib/signalHistory.ts`) :

- le score est recalculé jour par jour (`scoreSeries`), avec la variation depuis la clôture de la
  veille à la place de la variation sur 24 h (l'historique ne contient que des clôtures) ;
- pour chaque niveau : nombre de jours, variation moyenne du prix 7 et 30 jours plus tard, part des
  cas en hausse (un prix inchangé ne compte pas comme une hausse) ;
- une ligne de référence « Tous les jours » : un niveau qui ne fait pas mieux n'apporte rien ;
- « peu de cas » sous 10 jours ; graphique du prix avec ▲ / ▼ aux entrées en zone haussière ou
  baissière (un passage de ▲ à ▲▲ n'est pas une nouvelle entrée) et la moyenne 200 jours en
  pointillés ;
- un filtre « Tous / Au-dessus / En dessous » de la moyenne 200 jours : les statistiques ne portent
  alors que sur les jours de cette tendance de fond (la référence devient « Tous ces jours »). La
  moyenne n'existe qu'après 200 jours : sur 365 jours d'historique, le filtre porte sur environ
  165 jours.

Limites affichées : des jours consécutifs ne sont pas des essais indépendants, un an reste court.

## Vérification

Les tests comparent le RSI et le MACD à **pandas**, une implémentation indépendante, sur une série
de 300 jours (`src/lib/indicators.fixture.json`, régénérable avec `python scripts/indicator-fixtures.py`).
Des cas calculables à la main complètent : EMA de période 3, RSI à 50 et à 86,67, MACD nul sur un
prix constant, MACD tendant vers 7 sur une hausse linéaire.

## Différences avec le prototype

- Moyennes initialisées avec la moyenne simple des premiers jours (standard), et non avec le premier
  prix : les premières valeurs diffèrent légèrement.
- Calcul sur clôtures quotidiennes (le prototype utilisait des points horaires).
- Pas de RSI à 50 ni de « Neutre » par défaut quand l'historique manque.
