/** Familles d'une crypto, en texte : jamais la couleur seule pour distinguer. */
export function CategoryTags({ names }: { names: string[] }) {
  if (names.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Familles">
      {names.map((n) => (
        <li key={n} className="rounded-full border border-line px-2 py-0.5 text-xs text-muted">
          {n}
        </li>
      ))}
    </ul>
  )
}
