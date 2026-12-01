import { supabase } from './supabase'

export async function loadHiddenCoins(): Promise<string[]> {
  const { data, error } = await supabase.from('hidden_coins').select('coin_id')
  if (error) throw error
  return data.map((r) => r.coin_id)
}

export async function setCoinHidden(coinId: string, hidden: boolean): Promise<void> {
  const { error } = hidden
    ? await supabase.from('hidden_coins').insert({ coin_id: coinId })
    : await supabase.from('hidden_coins').delete().eq('coin_id', coinId)
  // 23505 : déjà masquée (autre appareil), le résultat voulu est atteint
  if (error && error.code !== '23505') throw error
}
