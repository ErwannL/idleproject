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

## Déploiement immédiat (webhook GitHub)

En plus du minuteur, GitHub prévient le serveur à chaque push : l'URL du webhook est
`https://ascendrya.com/api/hooks/deploy` (Caddy sur le serveur, ports 80/443 redirigés par la Freebox ; l'ancienne adresse Funnel marche aussi).
Caddy envoie ce chemin vers le récepteur local (127.0.0.1:9001), qui lance `idle-rpg-update` tout de suite ;
le reste du site (`/`) va vers le jeu (127.0.0.1:8787).
