# Mise à jour automatique du serveur « games »

À chaque push sur `main`, GitHub Actions (`.github/workflows/deploy-games.yml`) assemble la version serveur
(`server/`, `site/`, `src/`, `tools/deploy/`), vérifie la syntaxe, la démarre à l'essai sur une base jetable
(`/`, `/api/health`, `/api/preregister/count`) et la publie sur la branche **`deploy-games`** (réécrite à chaque
build : ne pas y travailler ; un push sur `test/deploy-games` publie sur `deploy-games-test`).

Sur le serveur, `idle-rpg-update.timer` lance `/usr/local/sbin/idle-rpg-update` toutes les 2 minutes (et le webhook
ci-dessous tout de suite). Si `deploy-games` a changé : extraction dans `/srv/idle-rpg-releases/<commit>`, sauvegarde
de la base des joueurs dans `/var/backups/idle-rpg/<date>/games.sqlite` (15 gardées), **échange atomique** de ce
dossier avec `/srv/idle-rpg` (`mv -T --exchange` : `/srv/idle-rpg` reste un vrai dossier, `server/index.mjs` ne
démarre pas derrière un lien symbolique), redémarrage d'`idle-rpg`, vérification de `/` et de l'API. En cas d'échec,
nouvel échange vers la version précédente, vérifiée à son tour ; le commit refusé est noté dans
`/var/lib/idle-rpg-src/deployed.failed` (pas réessayé, sauf `--force`). L'ancienne version reste dans
`/srv/idle-rpg-releases/previous-*` (2 gardées).

**Données des joueurs** : la base (`DB_FILE`) et les envois (`UPLOADS_DIR`) sont dans `/var/lib/idle-rpg`, jamais dans
une version : le script refuse de tourner si `/etc/idle-rpg.env` les place ailleurs, et refuse toute version qui
contiendrait un fichier `*.sqlite*` ou `*.db`. Une copie de la base est faite avant chaque bascule, en plus de la
sauvegarde nocturne (`idle-rpg-backup.timer`).

Accès au dépôt privé : clé de déploiement en lecture seule `/root/.ssh/idle-rpg-deploy`
(GitHub → Settings → Deploy keys : « games (mise à jour auto, lecture seule) »).
Essai d'une branche de test : `DEPLOY_BRANCH=deploy-games-test` dans `/etc/idle-rpg-update.env`.

Installation (sur le serveur, depuis ce dossier) :

```sh
sudo install -m 755 idle-rpg-update /usr/local/sbin/
sudo install -m 644 idle-rpg-update.service idle-rpg-update.timer /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now idle-rpg-update.timer
```

Suivi : `journalctl -u idle-rpg-update -u idle-rpg-hook`. Forcer une vérification : `sudo systemctl start idle-rpg-update`.

## Compte Kalyos

Compte unique pour tous les jeux du studio : Kalyos (même machine, `http://127.0.0.1:3100`) est le fournisseur
d'identité ; le jeu garde ses sessions, ses sauvegardes et son API publique (web, bureau, Android : rien ne change).
Activation : `KALYOS_IDENTITY_URL` et `KALYOS_IDENTITY_SECRET` dans `/etc/idle-rpg.env` (même secret que
`IDENTITY_API_SECRET` côté Kalyos), puis redémarrage d'`idle-rpg`. Sans ces deux variables, comptes locaux comme avant.

- Inscription et invité -> compte joueur : compte Kalyos d'abord (nom pris -> 409, Kalyos injoignable -> 503, rien de créé).
- Connexion : par Kalyos (nom d'utilisateur ou e-mail) ; si Kalyos est injoignable ou en erreur 5xx, dernier mot de passe
  connu en local (journalisé). Changement de nom : Kalyos puis local. Suppression : données du jeu effacées et lien retiré
  (le compte Kalyos reste).
- Kalyos appelle `POST /api/internal/kalyos/player-deleted` quand un joueur supprime son compte Kalyos. `/api/internal/*`
  doit rester bloqué par Caddy côté Internet.
- Import des comptes existants (une fois, idempotent ; idéalement serveur arrêté, sur la base réelle ou une copie) :

```sh
# Variables lues dans /etc/idle-rpg.env (jamais sur la ligne de commande), script lancé sous l'utilisateur du service
# (les fichiers -wal/-shm de la base doivent garder le bon propriétaire).
U=$(systemctl show -p User --value idle-rpg); U=${U:-root}
sudo U="$U" sh -c 'set -a; . /etc/idle-rpg.env; set +a; exec runuser -u "$U" -- node /srv/idle-rpg/tools/kalyos-import.mjs --db /var/lib/idle-rpg/games.sqlite --dry-run'
# puis la même commande sans --dry-run
```

Le script envoie les comptes joueurs (`guest = 0`) et les préinscriptions, écrit `accounts.kalyos_player_id`, affiche le
bilan (créés, liés, ignorés avec la raison, préinscriptions) et vérifie que les sauvegardes n'ont pas bougé (code 2 sinon).
Un compte « ignoré » (nom déjà pris sur Kalyos par un autre joueur) garde sa connexion locale.

## Déploiement immédiat (webhook GitHub)

En plus du minuteur, GitHub prévient le serveur à chaque push : l'URL du webhook est
`https://ascendrya.com/api/hooks/deploy` (Caddy sur le serveur, ports 80/443 redirigés par la Freebox ; l'ancienne adresse Funnel marche aussi).
Caddy envoie ce chemin vers le récepteur local (127.0.0.1:9001), qui lance `idle-rpg-update` tout de suite ;
le reste du site (`/`) va vers le jeu (127.0.0.1:8787).
