# Backtest

Outil éducatif : un backtest montre ce qu'une stratégie **aurait** donné sur le passé. Il ne prédit
rien et ne constitue pas un conseil financier.

Tout est calculé dans l'application (`src/lib/backtest.ts`), sur les clôtures quotidiennes lues dans
`price_history` (365 jours au plus, limite de la formule gratuite de CoinGecko). Aucun appel à
CoinGecko depuis le navigateur, aucune table ni migration nouvelle.

## Stratégies

| Stratégie         | Achat                                      | Vente                                     |
| ----------------- | ------------------------------------------ | ----------------------------------------- |
| RSI               | RSI < 30 (survendu), si pas de position    | RSI > 70 (suracheté), si position ouverte |
| Golden Cross      | EMA 20 passe au-dessus de l'EMA 50         | EMA 20 repasse sous l'EMA 50              |
| Croisement MACD   | MACD passe au-dessus de sa ligne de signal | MACD repasse sous sa ligne de signal      |
| Score des Signaux | score de l'onglet Signaux ≥ +1             | score ≤ −1                                |
| Achat régulier    | une part égale du capital tous les 7 jours | jamais                                    |

Le RSI est celui de l'écran Signaux (Wilder, 14 jours, `rsiSeries` = `rsi` jour par jour). Les EMA sont
les moyennes standard (initialisées par la moyenne simple, voir `docs/SIGNAUX.md`). Le prototype
initialisait l'EMA avec le premier prix : l'écart est faible mais réel.

Le score des Signaux est recalculé chaque jour (`scoreSeries`), avec la variation depuis la clôture
de la veille à la place de la variation sur 24 h. L'achat régulier découpe le capital en autant de
parts que de jours d'achat dans la période (jour de début, puis tous les 7 jours) ; la part pas encore
investie reste comptée dans la valeur du portefeuille.

## Règles de la simulation

- Les indicateurs sont calculés sur **tout l'historique** jusqu'à la date de fin : les jours d'avant
  la date de début servent de « chauffe ». Seules les opérations de la période sont simulées.
- Tout le capital est investi à l'achat, tout est revendu à la vente (une seule position).
- **Frais de 0,5 %** à chaque opération, comme le portefeuille simulé (le prototype prenait 0,1 %).
- Signal et exécution ont lieu à la **clôture du même jour**, comme le prototype. C'est optimiste : un
  vrai ordre passé le lendemain s'exécuterait à un autre prix.
- Une position encore ouverte à la fin est valorisée au dernier prix, **sans frais de vente**.
- « Acheter et garder » : un seul achat au premier jour de la période, frais compris, sans vente.
- Pas assez d'historique pour calculer les indicateurs : aucun signal n'est inventé, l'écran le dit
  (EMA 50 : 50 clôtures ; RSI : 15).

## Métriques

- **Rendement** : (valeur finale − capital) / capital.
- **Baisse maximale** : plus forte perte depuis un sommet de la valeur du portefeuille (le capital de
  départ compte comme premier sommet).
- **Ventes gagnantes** : une vente est gagnante si le résultat **net** du cycle achat → vente, frais
  compris, est positif. Le prototype comparait seulement les prix, sans les frais : une vente à
  +0,3 % comptait gagnante alors qu'elle perdait de l'argent.

## Écran

Onglet « Backtest » : crypto, stratégie, dates (bornées à l'historique disponible, 180 derniers jours
par défaut), capital. Résultat : métriques, courbe (stratégie en trait plein, « acheter et garder »
en pointillés, achats ▲ et ventes ▼ repérés par leur forme) et tableau des opérations. Rien ne repose
sur la couleur seule.

Sous les métriques, une phrase donne l'écart avec « acheter et garder » en points (« ▲ 6,5 points de
plus qu'acheter et garder »). Le bouton « Comparer toutes les stratégies » rejoue les 5 stratégies
sur la même crypto, la même période et le même capital (`compareStrategies`) et les présente dans un
tableau : rendement, écart avec « garder », baisse maximale, nombre d'opérations.
