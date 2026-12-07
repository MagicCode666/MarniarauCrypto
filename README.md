# MarniarauCrypto

PWA familiale de suivi, d'analyse et de simulation d'investissement crypto, pour apprendre.
**Outil éducatif : les signaux et simulations ne constituent pas des conseils financiers.**

Application : https://magiccode666.github.io/MarniarauCrypto/

Architecture et jalons : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Collecteur de prix : [docs/COLLECTEUR.md](docs/COLLECTEUR.md). Signaux : [docs/SIGNAUX.md](docs/SIGNAUX.md). Portefeuille : [docs/PORTEFEUILLE.md](docs/PORTEFEUILLE.md). Partage : [docs/PARTAGE.md](docs/PARTAGE.md). Backtest : [docs/BACKTEST.md](docs/BACKTEST.md). Mes coins et Lexique : [docs/MES-COINS-LEXIQUE.md](docs/MES-COINS-LEXIQUE.md). Mise en route : [docs/MISE-EN-ROUTE.md](docs/MISE-EN-ROUTE.md).

## Développement

```bash
npm install
cp .env.example .env.local   # puis renseigner l'URL et la clé anon du projet Supabase
npm run dev                  # http://localhost:5173
npm run lint && npm run typecheck && npm test && npm run build
```

Commits au format Conventional Commits (vérifié par commitlint).

## Versions

La version affichée dans l'appli vient de `package.json`, tenue à jour par release-please. À chaque
fusion dans `main`, il ouvre ou met à jour une PR « chore: release x.y.z » à partir des commits
conventionnels (`feat:` monte la version mineure, `fix:` la correction). La fusionner publie la
version : `package.json`, `CHANGELOG.md`, tag et release GitHub.
