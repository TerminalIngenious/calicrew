import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomBytes } from 'node:crypto';
import { uidDuJeton } from '../_lib/auth.js';
import { getDb } from '../_lib/push.js';
import {
  creeCode, creeDemande, emetJetons, lisClient, lisDemande,
  prendCode, rafraichis, verifiePkce,
} from '../_lib/mcp/jetons.js';
import { pageAutorisation } from '../_lib/mcp/page.js';

/**
 * Le serveur d'autorisation du connecteur MCP.
 *
 * Un connecteur distant ne peut pas demander de mot de passe : il n'a pas de
 * formulaire, et de toute façon personne ne doit confier le sien à une app
 * tierce. Le protocole prévu pour ça est OAuth 2.1 — l'app Claude s'inscrit
 * toute seule, envoie le membre sur une page de CaliCrew, et ne reçoit qu'un
 * jeton qui ne vaut que pour lui.
 *
 * Tout tient dans une seule fonction Vercel : le plan Hobby en autorise
 * douze, et un fichier par étape en aurait mangé cinq.
 *
 * Les clients sont publics — aucun secret ne leur est remis. C'est PKCE qui
 * prouve que celui qui échange le code est bien celui qui l'a demandé : sans
 * lui, un code intercepté dans la redirection suffirait.
 */

/** L'adresse publique du service, d'après l'en-tête de l'appel. */
function origine(req: VercelRequest): string {
  const hote = (req.headers['x-forwarded-host'] || req.headers.host) as string;
  const proto = (req.headers['x-forwarded-proto'] as string) || 'https';
  return `${proto}://${hote}`;
}

function cors(res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
}

/** Le corps d'un POST, qu'il arrive en JSON ou en formulaire. */
function corps(req: VercelRequest): Record<string, string> {
  if (typeof req.body === 'string') {
    const o: Record<string, string> = {};
    new URLSearchParams(req.body).forEach((v, k) => { o[k] = v; });
    return o;
  }
  return (req.body || {}) as Record<string, string>;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  const action = String(req.query.action || '');
  const base = origine(req);

  // Métadonnées du serveur d'autorisation. Publiques : elles ne font que
  // dire où frapper.
  if (action === 'as-metadata') {
    return res.status(200).json({
      issuer: base,
      authorization_endpoint: `${base}/api/oauth/authorize`,
      token_endpoint: `${base}/api/oauth/token`,
      registration_endpoint: `${base}/api/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['calicrew'],
    });
  }

  // Métadonnées de la ressource : elles désignent le serveur d'autorisation
  // à qui demander un jeton pour /api/mcp.
  if (action === 'rs-metadata') {
    return res.status(200).json({
      resource: `${base}/api/mcp`,
      authorization_servers: [base],
      scopes_supported: ['calicrew'],
      resource_name: 'CaliCrew',
    });
  }

  /*
   * Inscription dynamique.
   *
   * Ouverte, comme le prévoit le protocole : n'importe quel client peut
   * s'inscrire, et ça ne donne rien du tout. Un client_id ne permet que
   * d'envoyer quelqu'un sur la page d'autorisation — c'est le membre qui
   * décide, et le jeton n'existe qu'après son clic.
   */
  if (action === 'register') {
    if (req.method !== 'POST') return res.status(405).json({ error: 'invalid_request' });
    const c = req.body as { redirect_uris?: string[]; client_name?: string };
    const uris = c?.redirect_uris;
    if (!Array.isArray(uris) || uris.length === 0) {
      return res.status(400).json({ error: 'invalid_redirect_uri' });
    }
    const client_id = randomBytes(16).toString('hex');
    await getDb().collection('mcpClients').doc(client_id).set({
      client_id,
      redirect_uris: uris,
      client_name: c.client_name || '',
      createdAt: Date.now(),
    });
    return res.status(201).json({
      client_id,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      redirect_uris: uris,
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    });
  }

  /*
   * Début du flux : on vérifie la demande, on la met de côté, et on envoie
   * le membre sur la page d'autorisation de l'app.
   *
   * Aucune erreur n'est renvoyée au client tant que l'adresse de retour
   * n'est pas prouvée : rediriger vers une adresse non enregistrée ferait de
   * cette route un tremplin pour envoyer les gens n'importe où.
   */
  if (action === 'authorize') {
    const q = req.query as Record<string, string>;
    const client = q.client_id ? await lisClient(q.client_id) : null;
    if (!client || !q.redirect_uri || !client.redirect_uris.includes(q.redirect_uri)) {
      return res.status(400).send('Client ou adresse de retour inconnue.');
    }
    const retour = (erreur: string) => {
      const u = new URL(q.redirect_uri);
      u.searchParams.set('error', erreur);
      if (q.state) u.searchParams.set('state', q.state);
      return res.redirect(302, u.toString());
    };
    if (q.response_type !== 'code') return retour('unsupported_response_type');
    if (!q.code_challenge || q.code_challenge_method !== 'S256') return retour('invalid_request');

    const demande = await creeDemande({
      client_id: client.client_id,
      redirect_uri: q.redirect_uri,
      code_challenge: q.code_challenge,
      state: q.state,
      scope: q.scope,
      resource: q.resource,
    });
    /* Vers la page servie par le serveur, et non vers une route de l'app :
       on arrive ici depuis une autre application, sur un appareil dont on ne
       sait rien. Une page de l'app dépend du fichier que le navigateur a en
       cache ; celle-ci arrive toujours du réseau. */
    return res.redirect(302, `${base}/api/oauth/page?demande=${encodeURIComponent(demande)}`);
  }

  /** L'écran que le membre voit, avec sa question et ses deux boutons. */
  if (action === 'page') {
    const demande = String(req.query.demande || '');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // Jamais de cache : la page porte l'identifiant d'une demande unique.
    res.setHeader('Cache-Control', 'no-store, private');
    return res.status(200).send(pageAutorisation(demande));
  }

  /*
   * Le clic du membre.
   *
   * Appelée par la page d'autorisation, avec le jeton Firebase du membre
   * connecté : c'est la seule étape où l'identité se prouve, et elle se joue
   * dans l'app, pas chez le client.
   */
  if (action === 'approve') {
    if (req.method !== 'POST') return res.status(405).json({ erreur: 'Méthode' });
    const uid = await uidDuJeton(req);
    if (!uid) return res.status(401).json({ erreur: 'Non connecté' });

    const c = corps(req);
    const demande = await lisDemande(c.demande || '');
    if (!demande) return res.status(410).json({ erreur: 'Demande expirée' });
    await getDb().collection('mcpDemandes').doc(c.demande).delete();

    const u = new URL(demande.redirect_uri);
    if (demande.state) u.searchParams.set('state', demande.state);
    if (c.refus) {
      u.searchParams.set('error', 'access_denied');
      return res.status(200).json({ redirect: u.toString() });
    }
    const code = await creeCode({
      uid,
      client_id: demande.client_id,
      redirect_uri: demande.redirect_uri,
      code_challenge: demande.code_challenge,
      scope: demande.scope,
    });
    u.searchParams.set('code', code);
    return res.status(200).json({ redirect: u.toString() });
  }

  /** L'échange final, puis les renouvellements. */
  if (action === 'token') {
    if (req.method !== 'POST') return res.status(405).json({ error: 'invalid_request' });
    const c = corps(req);

    if (c.grant_type === 'refresh_token') {
      const jetons = await rafraichis(c.refresh_token || '', c.client_id || '');
      if (!jetons) return res.status(400).json({ error: 'invalid_grant' });
      return res.status(200).json({ token_type: 'Bearer', scope: 'calicrew', ...jetons });
    }

    if (c.grant_type !== 'authorization_code') {
      return res.status(400).json({ error: 'unsupported_grant_type' });
    }
    const code = await prendCode(c.code || '');
    if (!code) return res.status(400).json({ error: 'invalid_grant' });
    if (code.client_id !== c.client_id || code.redirect_uri !== c.redirect_uri) {
      return res.status(400).json({ error: 'invalid_grant' });
    }
    if (!c.code_verifier || !verifiePkce(c.code_verifier, code.code_challenge)) {
      return res.status(400).json({ error: 'invalid_grant' });
    }
    const jetons = await emetJetons(code.uid, code.client_id, code.scope);
    return res.status(200).json({ token_type: 'Bearer', scope: 'calicrew', ...jetons });
  }

  return res.status(404).json({ error: 'not_found' });
}
