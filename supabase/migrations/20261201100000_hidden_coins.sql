-- Jalon 6 : « Mes coins ». Chacun peut masquer des cryptos du catalogue commun dans ses propres
-- écrans (Prix, Signaux, Backtest, achats). Une préférence personnelle : rien n'est visible des
-- autres comptes. Le catalogue lui-même reste géré par l'administrateur.

create table public.hidden_coins (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  coin_id text not null references public.coins (coin_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, coin_id)
);

alter table public.hidden_coins enable row level security;

create policy hidden_coins_select_own on public.hidden_coins
  for select to authenticated using (user_id = auth.uid());
create policy hidden_coins_insert_own on public.hidden_coins
  for insert to authenticated with check (user_id = auth.uid());
create policy hidden_coins_delete_own on public.hidden_coins
  for delete to authenticated using (user_id = auth.uid());

revoke all on public.hidden_coins from anon, authenticated;
grant select, delete on public.hidden_coins to authenticated;
-- user_id vient de auth.uid() par défaut : on ne laisse choisir que la crypto
grant insert (coin_id) on public.hidden_coins to authenticated;

-- Tether est un stablecoin : on le range dans sa famille (affichée dans le Lexique)
update public.coins set categories = '{"Stablecoins"}' where coin_id = 'tether' and categories = '{}';
