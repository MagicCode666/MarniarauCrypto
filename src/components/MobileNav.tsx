import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { isMarketPath } from '../lib/nav'
import { BacktestIcon, CoinsIcon, MarketIcon, MoreIcon, WalletIcon } from './NavIcons'

const ITEM =
  'flex flex-1 flex-col items-center gap-0.5 border-t-2 pt-1.5 pb-1 text-[11px] leading-tight'
const itemClass = (active: boolean) =>
  `${ITEM} ${active ? 'border-accent font-semibold text-accent' : 'border-transparent text-muted'}`

/** Bouton de la barre ; `active` force l'état actif (Marché couvre deux écrans). */
function Item({
  to,
  label,
  icon,
  active,
}: {
  to: string
  label: string
  icon: ReactNode
  active: boolean
}) {
  return (
    <Link to={to} className={itemClass(active)} aria-current={active ? 'page' : undefined}>
      {icon}
      {label}
    </Link>
  )
}

/** Sélecteur Prix | Signaux affiché en haut des écrans du Marché sur mobile. */
export function MarketSwitch() {
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex-1 rounded px-3 py-1.5 text-center text-sm ${isActive ? 'bg-accent/15 font-semibold text-accent' : 'text-muted'}`
  return (
    <nav aria-label="Marché" className="flex gap-1 rounded-lg border border-line p-1">
      <NavLink to="/" end className={link}>
        Prix
      </NavLink>
      <NavLink to="/signaux" className={link}>
        Signaux
      </NavLink>
    </nav>
  )
}

/** Barre de navigation fixée en bas de l'écran sur téléphone, avec un panneau « Plus ». */
export function MobileNav({
  pseudo,
  onEditPseudo,
  onSignOut,
}: {
  pseudo: string | null
  onEditPseudo: () => void
  onSignOut: () => void
}) {
  const { pathname } = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const inMore = pathname.startsWith('/lexique')

  return (
    <>
      <nav
        aria-label="Sections"
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]"
      >
        <Item to="/" label="Marché" icon={<MarketIcon />} active={isMarketPath(pathname)} />
        <Item
          to="/portefeuille"
          label="Portefeuille"
          icon={<WalletIcon />}
          active={pathname.startsWith('/portefeuille')}
        />
        <Item
          to="/backtest"
          label="Backtest"
          icon={<BacktestIcon />}
          active={pathname.startsWith('/backtest')}
        />
        <Item
          to="/mes-coins"
          label="Mes coins"
          icon={<CoinsIcon />}
          active={pathname.startsWith('/mes-coins')}
        />
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          className={itemClass(inMore)}
        >
          <MoreIcon />
          Plus
        </button>
      </nav>

      {moreOpen && (
        <MoreSheet
          pseudo={pseudo}
          onClose={() => setMoreOpen(false)}
          onEditPseudo={() => {
            setMoreOpen(false)
            onEditPseudo()
          }}
          onSignOut={onSignOut}
        />
      )}
    </>
  )
}

function MoreSheet({
  pseudo,
  onClose,
  onEditPseudo,
  onSignOut,
}: {
  pseudo: string | null
  onClose: () => void
  onEditPseudo: () => void
  onSignOut: () => void
}) {
  const firstRef = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    firstRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const row = 'block w-full rounded px-4 py-3 text-left text-base hover:bg-line/40'

  return (
    <div className="fixed inset-0 z-20 flex items-end bg-black/60" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Plus"
        className="w-full rounded-t-xl border-t border-line bg-surface p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <Link ref={firstRef} to="/lexique" onClick={onClose} className={row}>
          Lexique
        </Link>
        {pseudo !== null && (
          <button type="button" onClick={onEditPseudo} className={row}>
            Mon pseudo <span className="text-sm text-muted">({pseudo})</span>
          </button>
        )}
        <button type="button" onClick={onSignOut} className={row}>
          Se déconnecter
        </button>
        <button type="button" onClick={onClose} className={`${row} text-center text-muted`}>
          Fermer
        </button>
      </div>
    </div>
  )
}
