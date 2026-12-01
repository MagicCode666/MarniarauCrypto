-- Jalon 7 : suppression de son propre compte.
--
-- Règles :
--  * le compte, le profil, les cryptos masquées sont supprimés ;
--  * les portefeuilles dont la personne est la seule membre (le sien, ses anciens portefeuilles
--    archivés par remise à zéro, un partagé resté vide) sont supprimés avec leurs transactions ;
--  * ses transactions dans un portefeuille où d'autres restent membres sont conservées, l'auteur
--    devient inconnu (le cash des autres reste exact) ;
--  * si elle est propriétaire d'un portefeuille partagé actif où d'autres sont membres, la
--    suppression est REFUSÉE : elle doit d'abord l'archiver (décision à elle, pas un effet de bord).

-- Portefeuilles partagés actifs, dont la personne est propriétaire, où d'autres sont membres.
create function public.account_deletion_blockers()
returns table (portfolio_id uuid, name text, member_count int)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, (select count(*)::int from public.portfolio_members a where a.portfolio_id = p.id)
  from public.portfolios p
  join public.portfolio_members m
    on m.portfolio_id = p.id and m.user_id = auth.uid() and m.role = 'owner'
  where p.kind = 'shared'
    and p.archived_at is null
    and exists (
      select 1 from public.portfolio_members o
      where o.portfolio_id = p.id and o.user_id <> auth.uid()
    )
  order by p.name
$$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_names text;
begin
  if v_uid is null then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;

  select string_agg('« ' || name || ' »', ', ') into v_names from public.account_deletion_blockers();
  if v_names is not null then
    raise exception 'Archive d’abord tes portefeuilles partagés où d’autres sont membres : %', v_names;
  end if;

  -- Portefeuilles dont il est le seul membre : supprimés avec leurs transactions
  delete from public.portfolios p
  where exists (
      select 1 from public.portfolio_members m
      where m.portfolio_id = p.id and m.user_id = v_uid
    )
    and not exists (
      select 1 from public.portfolio_members o
      where o.portfolio_id = p.id and o.user_id <> v_uid
    );

  -- Le reste suit par cascade (profil, appartenances, cryptos masquées) ou devient anonyme
  -- (auteur des transactions, créateur et utilisateur des invitations)
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.account_deletion_blockers(), public.delete_my_account()
  from public, anon;
grant execute on function public.account_deletion_blockers(), public.delete_my_account()
  to authenticated;
