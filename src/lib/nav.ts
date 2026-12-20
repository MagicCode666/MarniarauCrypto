/** « Marché » regroupe les écrans Prix (/) et Signaux (/signaux). */
export function isMarketPath(pathname: string): boolean {
  return pathname === '/' || pathname.startsWith('/signaux')
}
