import { createHash, randomBytes } from 'node:crypto';
import { getDb } from '../push.js';

/**
 * Les jetons du serveur MCP.
 *
 * Rien n'est rangé en clair. Un jeton volé en base vaut un compte : on ne
 * garde que son empreinte SHA-256, exactement comme un mot de passe. La
 * valeur n'existe qu'une fois, dans la réponse remise au client.
 *
 * Les durées sont courtes pour l'accès et longues pour le rafraîchissement :
 * un jeton d'accès qui fuite expire tout seul dans la journée, et le client
 * en redemande un sans jamais rouvrir de page.
 *
 * Aucune des collections `mcp*` n'apparaît dans `firestore.rules`, et c'est
 * exprès : une collection sans règle est refusée à tout le monde côté
 * client. Seul l'Admin SDK, qui contourne les règles, y touche. Si une règle
 * fourre-tout `match /{document=**}` arrivait un jour, ces collections
 * s'ouvriraient avec — un membre connecté pourrait alors lire le jeton d'un
 * autre et parler à son compte.
 */

export const DUREE_ACCES = 24 * 3600;
const DUREE_REFRESH = 90 * 24 * 3600 * 1000;
/** Un code d'autorisation ne sert qu'une fois, dans la seconde qui suit. */
const DUREE_CODE = 10 * 60 * 1000;
/** Le temps laissé au membre pour lire l'écran d'autorisation. */
export const DUREE_DEMANDE = 15 * 60 * 1000;

export function empreinte(valeur: string): string {
  return createHash('sha256').update(valeur).digest('hex');
}

export function secret(prefixe: string): string {
  return `${prefixe}_${randomBytes(32).toString('base64url')}`;
}

/** La vérification PKCE, méthode S256 — la seule que le serveur accepte. */
export function verifiePkce(verifier: string, challenge: string): boolean {
  const calcule = createHash('sha256').update(verifier).digest('base64url');
  // Comparaison simple : les deux valeurs sont publiques une fois le code
  // échangé, il n'y a pas de secret à protéger d'une attaque temporelle.
  return calcule === challenge;
}

export interface Client {
  client_id: string;
  redirect_uris: string[];
  client_name?: string;
  createdAt: number;
}

export interface Demande {
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  state?: string;
  scope?: string;
  resource?: string;
  expire: number;
}

export interface Code {
  uid: string;
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  scope?: string;
  expire: number;
}

export async function lisClient(id: string): Promise<Client | null> {
  const snap = await getDb().collection('mcpClients').doc(id).get();
  return snap.exists ? (snap.data() as Client) : null;
}

export async function lisDemande(id: string): Promise<Demande | null> {
  const snap = await getDb().collection('mcpDemandes').doc(id).get();
  if (!snap.exists) return null;
  const d = snap.data() as Demande;
  return d.expire > Date.now() ? d : null;
}

/**
 * Retire les champs absents avant d'écrire.
 *
 * Firestore refuse `undefined` et fait échouer l'écriture entière. Les
 * paramètres facultatifs d'OAuth — `state`, `scope`, `resource` — sont
 * absents la plupart du temps : sans ce nettoyage, une demande parfaitement
 * valide partait en erreur 500 au moment de l'enregistrer.
 */
function sansVides<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

export async function creeDemande(d: Omit<Demande, 'expire'>): Promise<string> {
  const id = randomBytes(18).toString('base64url');
  await getDb().collection('mcpDemandes').doc(id)
    .set(sansVides({ ...d, expire: Date.now() + DUREE_DEMANDE }));
  return id;
}

export async function creeCode(c: Omit<Code, 'expire'>): Promise<string> {
  const code = secret('ccc');
  await getDb().collection('mcpCodes').doc(empreinte(code))
    .set(sansVides({ ...c, expire: Date.now() + DUREE_CODE }));
  return code;
}

/** Consomme un code : il disparaît, qu'il soit valide ou non. */
export async function prendCode(code: string): Promise<Code | null> {
  const ref = getDb().collection('mcpCodes').doc(empreinte(code));
  const snap = await ref.get();
  if (!snap.exists) return null;
  await ref.delete();
  const c = snap.data() as Code;
  return c.expire > Date.now() ? c : null;
}

export interface Jetons {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export async function emetJetons(uid: string, client_id: string, scope?: string): Promise<Jetons> {
  const db = getDb();
  const acces = secret('cca');
  const refresh = secret('ccr');
  const maintenant = Date.now();
  await Promise.all([
    db.collection('mcpJetons').doc(empreinte(acces)).set({
      uid, client_id, scope: scope || '', expire: maintenant + DUREE_ACCES * 1000,
    }),
    db.collection('mcpRefresh').doc(empreinte(refresh)).set({
      uid, client_id, scope: scope || '', expire: maintenant + DUREE_REFRESH,
    }),
  ]);
  return { access_token: acces, refresh_token: refresh, expires_in: DUREE_ACCES };
}

/**
 * Échange un jeton de rafraîchissement contre un neuf.
 *
 * L'ancien est détruit au passage : le client est public, son jeton voyage
 * sans secret pour le prouver, et le faire tourner est ce qui permet de
 * repérer un vol — le voleur et le propriétaire ne peuvent pas s'en servir
 * tous les deux.
 */
export async function rafraichis(refresh: string, client_id: string): Promise<Jetons | null> {
  const ref = getDb().collection('mcpRefresh').doc(empreinte(refresh));
  const snap = await ref.get();
  if (!snap.exists) return null;
  const d = snap.data() as { uid: string; client_id: string; scope?: string; expire: number };
  await ref.delete();
  if (d.expire < Date.now() || d.client_id !== client_id) return null;
  return emetJetons(d.uid, d.client_id, d.scope);
}

/** L'uid derrière un jeton d'accès MCP, ou null. */
export async function uidDuJetonMcp(entete: string | undefined): Promise<string | null> {
  if (!entete || !entete.startsWith('Bearer ')) return null;
  const snap = await getDb().collection('mcpJetons').doc(empreinte(entete.slice(7))).get();
  if (!snap.exists) return null;
  const d = snap.data() as { uid: string; expire: number };
  return d.expire > Date.now() ? d.uid : null;
}
