import { useMemo, useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import { BacktestChart } from '../components/BacktestChart'
import { Change } from '../components/Change'
import { MarketStatus } from '../components/MarketStatus'
import { useVisibleCoins } from '../hooks/useHiddenCoins'
import { useHistory } from '../hooks/useHistory'
import type { MarketState } from '../hooks/useMarket'
import {
  BACKTEST_FEE_RATE,
  compareStrategies,
  diffShort,
  roundDiff,
  verdictText,
  ERROR_TEXTS,
  runBacktest,
  STRATEGIES,
  type BacktestOutcome,
  type ComparisonRow,
  type StrategyId,
} from '../lib/backtest'
import { formatEur, formatSignedEur } from '../lib/format'
import { DISCLAIMER } from '../lib/signalTexts'

/** Jours d'historique chargés : le maximum offert par la formule gratuite de CoinGecko. */
export const BACKTEST_DAYS = 365
const DEFAULT_SPAN_DAYS = 180

const inputCls = 'w-full rounded border border-line bg-bg px-3 py-2 text-sm'

function addDays(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + delta)
  return d.toISOString().slice(0, 10)
}

function frDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'UTC' })
}

function Metric({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-lg font-semibold tabular-nums">{children}</div>
    </div>
  )
}

const fr2 = (v: number) =>
  v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function Verdict({
  returnPct,
  holdPct,
  short = false,
}: {
  returnPct: number
  holdPct: number
  short?: boolean
}) {
  const diff = roundDiff(returnPct, holdPct)
  const color = diff > 0 ? 'text-up' : diff < 0 ? 'text-down' : 'text-muted'
  return short ? (
    <span
      className={`${color} whitespace-nowrap font-medium`}
      title={verdictText(returnPct, holdPct)}
    >
      {diffShort(returnPct, holdPct)}
    </span>
  ) : (
    <span className={`${color} font-medium`}>{verdictText(returnPct, holdPct)}</span>
  )
}

type Comparison = { coinName: string; startDay: string; endDay: string; rows: ComparisonRow[] }

type Run = { coinName: string; strategy: StrategyId; startDay: string; outcome: BacktestOutcome }

/** Écran « Backtest » : rejoue une stratégie sur les prix passés, sans argent réel. */
export function BacktestPage() {
  const state = useOutletContext<MarketState>()
  const allCoins = useMemo(() => state.market?.coins ?? [], [state.market])
  const coins = useVisibleCoins(allCoins)

  const [coinChoice, setCoinChoice] = useState<string | null>(null)
  const [strategy, setStrategy] = useState<StrategyId>('rsi')
  const [startChoice, setStartChoice] = useState<string | null>(null)
  const [endChoice, setEndChoice] = useState<string | null>(null)
  const [capital, setCapital] = useState('1000')
  const [run, setRun] = useState<Run | null>(null)
  const [comparison, setComparison] = useState<Comparison | null>(null)

  const coinId = coinChoice ?? coins[0]?.coinId ?? null
  const history = useHistory(coinId, BACKTEST_DAYS)
  const points = useMemo(() => (history.status === 'ready' ? history.points : []), [history])

  const firstDay = points[0]?.day ?? null
  const lastDay = points[points.length - 1]?.day ?? null
  // Par défaut : les 180 derniers jours disponibles
  const endDay = endChoice ?? lastDay ?? ''
  const defaultStart = lastDay === null ? '' : addDays(lastDay, -DEFAULT_SPAN_DAYS)
  const startDay =
    startChoice ?? (firstDay !== null && defaultStart < firstDay ? firstDay : defaultStart)

  const strategyInfo = STRATEGIES.find((s) => s.id === strategy) ?? STRATEGIES[0]

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const coin = coins.find((c) => c.coinId === coinId)
    if (!coin) return
    setComparison(null)
    setRun({
      coinName: coin.name,
      strategy,
      startDay,
      outcome:
        startDay > endDay
          ? { status: 'error', error: 'too-short' }
          : runBacktest({ points, strategy, startDay, endDay, capitalEur: Number(capital) }),
    })
  }

  const onCompare = () => {
    const coin = coins.find((c) => c.coinId === coinId)
    if (!coin) return
    setRun(null)
    setComparison({
      coinName: coin.name,
      startDay,
      endDay,
      rows:
        startDay > endDay
          ? STRATEGIES.map((st) => ({
              strategy: st.id,
              outcome: { status: 'error', error: 'too-short' },
            }))
          : compareStrategies({ points, startDay, endDay, capitalEur: Number(capital) }),
    })
  }

  const ok = run?.outcome.status === 'ok' ? run.outcome.result : null
  const failed = run?.outcome.status === 'error' ? run.outcome.error : null

  return (
    <main className="flex flex-col gap-5">
      <p className="border-l-4 border-line pl-3 text-sm text-muted">{DISCLAIMER}</p>
      <MarketStatus state={state} />
      <p className="text-sm text-muted">
        Le backtest rejoue une stratégie sur les prix passés pour voir ce qu’elle aurait donné. Le
        passé ne garantit rien pour l’avenir.
      </p>

      <form
        onSubmit={onSubmit}
        className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Crypto</span>
            <select
              className={inputCls}
              value={coinId ?? ''}
              onChange={(e) => {
                setCoinChoice(e.target.value)
                // Les dates proposées dépendent de l'historique de la crypto
                setStartChoice(null)
                setEndChoice(null)
              }}
            >
              {coins.map((c) => (
                <option key={c.coinId} value={c.coinId}>
                  {c.name} ({c.symbol})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Stratégie</span>
            <select
              className={inputCls}
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as StrategyId)}
            >
              {STRATEGIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Date de début</span>
            <input
              type="date"
              className={inputCls}
              value={startDay}
              min={firstDay ?? undefined}
              max={lastDay ?? undefined}
              onChange={(e) => setStartChoice(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Date de fin</span>
            <input
              type="date"
              className={inputCls}
              value={endDay}
              min={firstDay ?? undefined}
              max={lastDay ?? undefined}
              onChange={(e) => setEndChoice(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Capital de départ (€)</span>
            <input
              type="number"
              inputMode="decimal"
              min={10}
              step={10}
              className={inputCls}
              value={capital}
              onChange={(e) => setCapital(e.target.value)}
            />
          </label>
        </div>

        <p className="text-xs text-muted">
          {strategyInfo.description} Frais de {(BACKTEST_FEE_RATE * 100).toLocaleString('fr-FR')} %
          par opération. Historique disponible : {BACKTEST_DAYS} jours maximum
          {firstDay && lastDay ? ` (du ${frDay(firstDay)} au ${frDay(lastDay)})` : ''}.
        </p>

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={history.status !== 'ready' || points.length === 0}
            className="rounded bg-accent px-4 py-2 text-sm font-semibold text-bg disabled:opacity-50"
          >
            {history.status === 'loading' ? 'Chargement des prix…' : 'Lancer le backtest'}
          </button>
          <button
            type="button"
            onClick={onCompare}
            disabled={history.status !== 'ready' || points.length === 0}
            className="rounded border border-line px-4 py-2 text-sm disabled:opacity-50"
          >
            Comparer toutes les stratégies
          </button>
        </div>
        {history.status === 'error' && (
          <p role="alert" className="text-sm text-down">
            Historique indisponible pour le moment. Réessaie dans un instant.
          </p>
        )}
      </form>

      {failed && (
        <p role="alert" className="rounded-lg border border-line bg-surface p-4 text-sm text-down">
          {ERROR_TEXTS[failed]}
        </p>
      )}

      {run && ok && (
        <section aria-label="Résultat du backtest" className="flex flex-col gap-5">
          <h2 className="text-lg font-semibold">
            {run.coinName} · {STRATEGIES.find((s) => s.id === run.strategy)?.label}
          </h2>

          <p className="text-sm">
            <Verdict returnPct={ok.returnPct} holdPct={ok.holdReturnPct} /> sur cette période.
          </p>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Metric label="Rendement de la stratégie">
              <Change pct={ok.returnPct} />
            </Metric>
            <Metric label="Acheter et garder">
              <Change pct={ok.holdReturnPct} />
            </Metric>
            <Metric label="Valeur finale">
              {formatEur(ok.finalValueEur)}
              <div className="text-xs font-normal text-muted">
                {formatSignedEur(ok.finalValueEur - ok.capitalEur)} sur {formatEur(ok.capitalEur)}
              </div>
            </Metric>
            <Metric label="Baisse maximale">
              {ok.maxDrawdownPct.toLocaleString('fr-FR', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{' '}
              %
              <div className="text-xs font-normal text-muted">
                plus forte perte depuis un sommet
              </div>
            </Metric>
            <Metric label="Ventes gagnantes">
              {ok.sells === 0 ? '—' : `${ok.wins} sur ${ok.sells}`}
              <div className="text-xs font-normal text-muted">
                {ok.sells === 0 ? 'aucune vente' : 'frais compris'}
              </div>
            </Metric>
          </div>

          {ok.readyDay !== null && ok.readyDay > run.startDay && (
            <p className="text-sm text-muted">
              Cette stratégie ne dispose de ses indicateurs qu’à partir du {frDay(ok.readyDay)} :
              aucun signal avant cette date.
            </p>
          )}
          {ok.readyDay === null && (
            <p className="text-sm text-muted">
              Pas assez d’historique avant la fin de la période pour calculer les indicateurs de
              cette stratégie : aucun signal.
            </p>
          )}
          {ok.trades.length === 0 && ok.readyDay !== null && (
            <p className="rounded-lg border border-line bg-surface p-4 text-center text-sm text-muted">
              Aucun signal sur cette période avec cette stratégie. Essaie une période plus longue ou
              une autre crypto.
            </p>
          )}
          {ok.openPosition && (
            <p className="text-sm text-muted">
              Une position est encore ouverte à la fin : elle est comptée au dernier prix, sans les
              frais de vente.
            </p>
          )}

          <div className="rounded-lg border border-line p-4">
            <BacktestChart result={ok} />
          </div>

          {ok.trades.length > 0 && (
            <div className="relative overflow-x-auto rounded-lg border border-line">
              <table className="w-full border-collapse text-sm">
                <caption className="px-3 py-2 text-left text-sm font-semibold">
                  Opérations ({ok.trades.length})
                </caption>
                <thead className="bg-surface">
                  <tr className="text-xs uppercase tracking-wide text-muted">
                    <th scope="col" className="px-3 py-2 text-left font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-3 py-2 text-left font-medium">
                      Opération
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">
                      Prix
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">
                      Frais
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">
                      Valeur
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">
                      Résultat du cycle
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ok.trades.map((t) => (
                    <tr key={`${t.day}-${t.type}`} className="border-t border-line">
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums">{frDay(t.day)}</td>
                      <td
                        className={`whitespace-nowrap px-3 py-2 font-medium ${t.type === 'buy' ? 'text-up' : 'text-down'}`}
                      >
                        {t.type === 'buy' ? '▲ Achat' : '▼ Vente'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {formatEur(t.priceEur)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {formatEur(t.feeEur)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {formatEur(t.valueEur)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {t.cycleReturnPct === undefined ? '—' : <Change pct={t.cycleReturnPct} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {comparison && <ComparisonTable comparison={comparison} />}
    </main>
  )
}

/** Toutes les stratégies sur la même crypto et la même période, face à « acheter et garder ». */
function ComparisonTable({ comparison }: { comparison: Comparison }) {
  const hold = comparison.rows.find((r) => r.outcome.status === 'ok')
  const holdPct = hold?.outcome.status === 'ok' ? hold.outcome.result.holdReturnPct : null
  const error = comparison.rows.find((r) => r.outcome.status === 'error')
  if (holdPct === null) {
    return (
      <p role="alert" className="rounded-lg border border-line bg-surface p-4 text-sm text-down">
        {error?.outcome.status === 'error' ? ERROR_TEXTS[error.outcome.error] : ''}
      </p>
    )
  }
  return (
    <section aria-label="Comparaison des stratégies" className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">
        {comparison.coinName} · toutes les stratégies du {frDay(comparison.startDay)} au{' '}
        {frDay(comparison.endDay)}
      </h2>
      <p className="text-sm">
        Acheter et garder : <Change pct={holdPct} />
      </p>
      <div className="relative overflow-x-auto rounded-lg border border-line">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-surface">
            <tr className="text-xs uppercase tracking-wide text-muted">
              <th scope="col" className="px-3 py-2 text-left font-medium">
                Stratégie
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Rendement
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Face à « garder »
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Baisse max.
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Opérations
              </th>
            </tr>
          </thead>
          <tbody>
            {comparison.rows.map(({ strategy, outcome }) => {
              const info = STRATEGIES.find((st) => st.id === strategy)
              if (outcome.status !== 'ok')
                return (
                  <tr key={strategy} className="border-t border-line">
                    <th scope="row" className="px-3 py-2 text-left font-medium" title={info?.label}>
                      {info?.short}
                    </th>
                    <td colSpan={4} className="px-3 py-2 text-muted">
                      {ERROR_TEXTS[outcome.error]}
                    </td>
                  </tr>
                )
              const r = outcome.result
              return (
                <tr key={strategy} className="border-t border-line">
                  <th scope="row" className="px-3 py-2 text-left font-medium" title={info?.label}>
                    {info?.short}
                  </th>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                    <Change pct={r.returnPct} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    {r.trades.length === 0 && r.readyDay !== null ? (
                      <span className="text-muted">Aucun signal</span>
                    ) : (
                      <Verdict returnPct={r.returnPct} holdPct={r.holdReturnPct} short />
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                    {fr2(r.maxDrawdownPct)} %
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.trades.length}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">
        Mêmes frais ({(BACKTEST_FEE_RATE * 100).toLocaleString('fr-FR')} %) et même capital pour
        toutes. Une stratégie qui gagne sur une période peut perdre sur une autre : essaie plusieurs
        périodes et plusieurs cryptos avant d’en tirer une conclusion.
      </p>
    </section>
  )
}
