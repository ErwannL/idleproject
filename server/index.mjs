// Point d'entrée : `node server/index.mjs`. Configuration par variables d'environnement (voir .env.example).
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.mjs';
import { openDatabase } from './db.mjs';
import { createMailer } from './mailer.mjs';
import { createGoogleVerifier, createStripeVerifier } from './payments.mjs'; // v10.48 (lot 5)

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

export function startServer({
  port = Number(process.env.PORT) || 8787,
  host = process.env.HOST || '127.0.0.1',
  dbFile = process.env.DB_FILE || resolve(ROOT, 'data', 'games.sqlite'),
  siteDir = process.env.SITE_DIR || resolve(ROOT, 'site'),
  webDir = process.env.WEB_DIR || resolve(ROOT, 'dist', 'web'),
  uploadsDir = process.env.UPLOADS_DIR || resolve(ROOT, 'data', 'uploads'),
  trustProxy = process.env.TRUST_PROXY === '1',
  adminPasswordHash = process.env.ADMIN_PASSWORD_HASH || '',
  gameWeb = process.env.GAME_WEB === '1',
  videoMaxBytes = (Number(process.env.VIDEO_MAX_MB) || 4096) * 1048576,
  siteStatsRetentionDays = Number(process.env.SITE_STATS_RETENTION_DAYS) || 395, // mesure d'audience : purge des événements bruts (13 mois)
  // Compte unique du studio : identité déléguée à Kalyos (les deux variables, sinon comptes locaux comme avant).
  kalyosIdentityUrl = process.env.KALYOS_IDENTITY_URL || '',
  kalyosIdentitySecret = process.env.KALYOS_IDENTITY_SECRET || '',
  // v10.48 (lot 5) : économie serveur et paiements. Toutes ces valeurs restent hors du dépôt (/etc/idle-rpg.env).
  economyAuthority = process.env.ECONOMY_AUTHORITY === '1',
  summonSecret = process.env.SUMMON_SECRET || '',
} = {}) {
  const db = openDatabase(dbFile);
  const log = (line) => console.log(`${new Date().toISOString()} ${line}`);
  // Emails de la préinscription (Brevo) : clé et adresses dans /etc/idle-rpg.env, jamais dans le dépôt.
  const mailer = createMailer({ apiKey: process.env.BREVO_API_KEY || '', from: process.env.MAIL_FROM || 'Ascendrya <contact@ascendrya.com>', baseUrl: process.env.PUBLIC_BASE_URL || 'https://ascendrya.com', log });
  if (!process.env.BREVO_API_KEY) log('BREVO_API_KEY absente : les emails de préinscription sont seulement journalisés');
  if (kalyosIdentityUrl && kalyosIdentitySecret) log(`compte unique : identité déléguée à Kalyos (${kalyosIdentityUrl})`);
  else if (kalyosIdentityUrl || kalyosIdentitySecret) log('compte unique : KALYOS_IDENTITY_URL et KALYOS_IDENTITY_SECRET vont ensemble ; comptes locaux seulement');
  if (kalyosIdentitySecret && kalyosIdentitySecret.length < 32) log('compte unique : KALYOS_IDENTITY_SECRET fait moins de 32 caractères');
  const google = createGoogleVerifier({ packageName: process.env.GOOGLE_PLAY_PACKAGE || '', serviceAccountFile: process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_FILE || '' });
  const stripe = createStripeVerifier({ secretKey: process.env.STRIPE_SECRET_KEY || '', webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '' });
  log(`économie serveur : ${economyAuthority ? 'active' : 'désactivée (ECONOMY_AUTHORITY=1 pour l\'activer)'} ; paiements : Google Play ${google.configured ? 'prêt' : 'non configuré'}, Stripe ${stripe.configured ? 'prêt' : 'non configuré'}`);
  const server = createServer(createApp({ db, siteDir, webDir, uploadsDir, trustProxy, adminPasswordHash, gameWeb, videoMaxBytes, siteStatsRetentionDays, log, mailer, kalyosIdentityUrl, kalyosIdentitySecret,
    economyAuthority, summonSecret, google, stripe, googleNotifyToken: process.env.GOOGLE_PLAY_RTDN_TOKEN || '', publicBaseUrl: process.env.PUBLIC_BASE_URL || 'https://ascendrya.com' }));
  server.listen(port, host, () => log(`écoute sur ${host}:${port}`));
  const close = () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', close);
  process.on('SIGTERM', close);
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startServer();
