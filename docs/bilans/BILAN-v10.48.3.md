# BILAN v10.48.3 : corrections de l'audit global v10.47 — lot 5 (serveur, paiements, boutique)

Branche `v10.48-lot5-serveur`, partie de `main`. Source : `PROMPT-CORRECTIONS-v10.48.md`, lot 5 (n° 2, n° 3, n° 5).
Plan écrit d'abord, puis le code : `docs/plans/v10.48-lot5-serveur-paiements.md` (avec ce qui est fait, les écarts au plan
et les étapes d'activation). Bilans précédents : `docs/bilans/`.

Étiquettes : **[TEST]** test du dépôt ; **[CODE]** seulement lu dans le code. Aucun vrai paiement, aucun compte Google Play
ni Stripe, aucun téléphone : **le parcours d'achat n'a pas été testé de bout en bout**.

**Tout est éteint par défaut.** Sans `ECONOMY_AUTHORITY=1` et sans clés de paiement, le serveur et le jeu se comportent
comme en v10.48.2 (sauf l'ordre de la Boutique). Aucune clé ni aucun secret n'est dans le dépôt.

## Ce qui change

| N° | Défaut du rapport | Correction | Preuve |
|---|---|---|---|
| 2 (P0) | Le serveur accepte n'importe quel solde de gemmes, tickets et héros envoyé par le client | `server/economy.mjs` : portefeuille serveur (`wallets`), journal (`ledger`), achats (`purchases`). Le portefeuille naît de la dernière sauvegarde (rien n'est retiré). Une sauvegarde est **alignée** sur le portefeuille : les gains de jeu sont acceptés dans une réserve (30 000 gemmes, +2 780 par heure ; 120 tickets, +6 par heure), le reste est corrigé et le jeu se réaligne sans perdre la partie. Les **invocations** d'un compte en ligne sont tirées par le serveur (`POST /api/summon`, graine secrète HMAC, pitié gardée par le serveur, même code de tirage que le jeu) ; hors ligne : « Connexion nécessaire pour invoquer » (FR, EN, KO). Les invités et comptes locaux gardent le fonctionnement actuel | [TEST] `v1048-lot5-serveur` 13/13 (dont l'API HTTP réelle en local) |
| 3 (P0) | Paiements vérifiés par le client ; aucun fournisseur branché | `server/payments.mjs` : **Google Play** (compte de service, jeton OAuth signé RS256, `purchases.products.get`, crédit seulement si payé, accusé de réception, notifications d'annulation) et **Stripe Checkout** pour le PC (session de paiement, webhook signé contrôlé, 5 min de tolérance, remboursements). Crédit idempotent (un reçu rejoué ne crédite pas deux fois, un reçu d'un autre compte est refusé), remboursement jamais sous zéro, `GET /api/store/purchases` pour restaurer les achats. Le jeu choisit le fournisseur selon la plateforme et ce que le serveur annonce, et livre une seule fois chaque achat payé (« Achat livré : … ») | [TEST] signatures valide / fausse / périmée, achat payé seulement, livraison unique ; [CODE] appels réels à Google et Stripe |
| 5 (P1) | Boutique tournée vers les packs de gemmes | Onglets dans l'ordre Abonnements (Pass, Bénédiction), Skins, Thèmes, Packs, Gemmes, Tickets ; la Boutique s'ouvre sur les Abonnements. Aucun prix ni contenu changé | [TEST] `v1012-shop`, `v928` |

Écarts au plan : pas de route `POST /api/economy/claim` (les gains de jeu passent par la sauvegarde, dans la réserve) ;
une sauvegarde au-delà de la réserve est corrigée plutôt que refusée. Détail dans le plan.

## Ce que tu dois fournir (rien n'est dans le dépôt)

| Pour | Quoi | Variable |
|---|---|---|
| Tous | Graine secrète des tirages (32 octets aléatoires), puis allumer l'autorité | `SUMMON_SECRET`, `ECONOMY_AUTHORITY=1` |
| Android | Greffon Capacitor de facturation qui expose `NativePurchases.purchaseProduct` et renvoie `purchaseToken` (par ex. `@capgo/native-purchases`) : **à installer**, pas fait ici | — |
| Android | Produits créés dans la Play Console avec les mêmes `id` que la Boutique ; nom du paquet | `GOOGLE_PLAY_PACKAGE` (`com.ascendrya.app`) |
| Android | Compte de service Google Cloud lié à la Play Console (fichier JSON, hors dépôt) | `GOOGLE_PLAY_SERVICE_ACCOUNT_FILE` |
| Android | Jeton de l'URL de poussée des notifications temps réel (Pub/Sub) | `GOOGLE_PLAY_RTDN_TOKEN` |
| PC | Compte Stripe : clé secrète, webhook vers `/api/store/notify/stripe` (`checkout.session.completed`, `charge.refunded`) | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `PUBLIC_BASE_URL` |

Toutes ces variables sont décrites dans `.env.example`. Ensuite : essayer avec un compte de test Google (achats de test) et
le mode test de Stripe avant d'ouvrir au public.

## Tests

- [TEST] `v1048-lot5-serveur` : 13/13. Serveur, sauvegarde en ligne, Kalyos : 51/51. Invocations et économie : 186/186.
  Boutique : 13/13.
- [TEST] Après recalage sur `main` (lots 2, 3, 4 B) : serveur, sauvegarde en ligne, Boutique, économie, invocations, héros, missions et
  tests v10.48 : 238 réussis, 0 échec (1 ignoré). Suite complète avec les lots 2, 3, 4 B et 5 ensemble : voir le bilan v10.48.1.

## Reste à faire

- Installer le greffon de facturation Android, créer les produits, fournir les clés, puis tester un achat réel de bout en bout
  (Google : achats de test ; Stripe : mode test).
- Abonnements Google Play (`subscriptionsv2`) : les produits sont vérifiés comme des achats uniques ; à compléter quand
  les abonnements seront créés dans la Play Console.
