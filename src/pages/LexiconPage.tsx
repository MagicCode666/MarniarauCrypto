import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { CategoryTags } from '../components/CategoryTags'
import type { MarketState } from '../hooks/useMarket'
import { FAMILIES, PROFILES, TERMS, type Term } from '../lib/lexicon'
import type { CoinView } from '../lib/market'

type Section = 'indicators' | 'cryptos'

function TermCard({ t }: { t: Term }) {
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
      <h3>
        <span className="text-lg font-bold">{t.term}</span>
        <span className="ml-2 text-xs text-muted">{t.fullName}</span>
      </h3>
      <p className="text-sm leading-relaxed">{t.definition}</p>
      <ul className="flex flex-col gap-1">
        {t.points.map((p) => (
          <li key={p} className="flex gap-2 text-xs leading-relaxed text-muted">
            <span aria-hidden="true">›</span>
            <span>{p}</span>
          </li>
        ))}
      </ul>
      <p className="mt-auto border-t border-line pt-3 text-xs italic text-muted">⚠ {t.limit}</p>
    </article>
  )
}

function CoinProfile({ coin }: { coin: CoinView }) {
  const p = PROFILES[coin.coinId]
  return (
    <article className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5">
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-bold">{coin.name}</h3>
        <span className="text-sm text-muted">{coin.symbol}</span>
        <span className="ml-auto">
          <CategoryTags names={coin.categories} />
        </span>
      </header>
      {p === undefined ? (
        <p className="text-sm text-muted">
          Fiche détaillée non disponible pour cette crypto.{' '}
          <a
            className="underline"
            href={`https://www.coingecko.com/en/coins/${encodeURIComponent(coin.coinId)}`}
            target="_blank"
            rel="noreferrer"
          >
            Consulte CoinGecko pour en savoir plus.
          </a>
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded bg-bg p-2.5">
              <dt className="mb-0.5 text-muted">Créée en</dt>
              <dd className="font-semibold">{p.created}</dd>
            </div>
            <div className="rounded bg-bg p-2.5">
              <dt className="mb-0.5 text-muted">Corrélation avec le Bitcoin</dt>
              <dd className="font-semibold">{p.btcCorrelation}</dd>
            </div>
          </dl>
          <div>
            <h4 className="mb-1 text-xs text-muted">Fondateur(s)</h4>
            <p className="text-sm">{p.founders}</p>
          </div>
          <div>
            <h4 className="mb-1 text-xs text-muted">Idée principale</h4>
            <p className="text-sm leading-relaxed">{p.idea}</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded border border-line p-3">
              <h4 className="mb-1 text-xs font-semibold text-up">▲ Point fort</h4>
              <p className="text-xs leading-relaxed">{p.strength}</p>
            </div>
            <div className="rounded border border-line p-3">
              <h4 className="mb-1 text-xs font-semibold text-down">▼ Risque principal</h4>
              <p className="text-xs leading-relaxed">{p.risk}</p>
            </div>
          </div>
        </>
      )}
    </article>
  )
}

/** Écran « Lexique » : indicateurs, familles de cryptos et fiche de chaque crypto du catalogue. */
export function LexiconPage() {
  const state = useOutletContext<MarketState>()
  const [section, setSection] = useState<Section>('indicators')
  const coins = state.market?.coins ?? []

  return (
    <main className="flex flex-col gap-5">
      <div className="flex gap-2" role="group" aria-label="Sections du lexique">
        {(
          [
            ['indicators', 'Indicateurs'],
            ['cryptos', 'Cryptos & familles'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={section === id}
            onClick={() => setSection(id)}
            className={`rounded-full border px-4 py-1.5 text-sm ${section === id ? 'border-accent font-semibold text-accent' : 'border-line text-muted'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {section === 'indicators' && (
        <>
          <p className="text-sm text-muted">
            Comprendre les indicateurs utilisés dans MarniarauCrypto.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {TERMS.map((t) => (
              <TermCard key={t.term} t={t} />
            ))}
          </div>
        </>
      )}

      {section === 'cryptos' && (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Les grandes familles de cryptomonnaies</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {FAMILIES.map((f) => (
                <article
                  key={f.name}
                  className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4"
                >
                  <h3 className="flex flex-wrap items-baseline gap-2">
                    <span className="font-bold">{f.name}</span>
                    {f.subtitle && <span className="text-xs text-muted">{f.subtitle}</span>}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted">{f.description}</p>
                  <p className="text-xs text-muted">Exemples : {f.examples}</p>
                </article>
              ))}
            </div>
          </section>
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Fiches par crypto</h2>
            {coins.length === 0 && (
              <p className="text-sm text-muted">Aucune crypto dans le catalogue pour l’instant.</p>
            )}
            {coins.map((coin) => (
              <CoinProfile key={coin.coinId} coin={coin} />
            ))}
          </section>
        </>
      )}
    </main>
  )
}
