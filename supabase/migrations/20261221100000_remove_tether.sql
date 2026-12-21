-- Retrait de Tether (USDT) du catalogue, à la demande de Nico : stablecoin adossé au dollar, son
-- « prix » en euros ne fait que suivre le cours EUR/USD et fausse la lecture des signaux.
--
-- La suppression emporte en cascade son prix, son historique et les masquages des utilisateurs.
-- Les transactions ne sont pas en cascade : si un portefeuille en contenait, la migration
-- échouerait au lieu d'effacer des opérations (vérifié avant : aucune transaction en Tether).
delete from public.coins where coin_id = 'tether';
