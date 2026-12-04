import type { VercelRequest, VercelResponse } from '@vercel/node';
import { uidDuJetonMcp } from './_lib/mcp/jetons.js';
import { OUTILS, outilParNom } from './_lib/mcp/outils.js';

/**
 * Le connecteur MCP de CaliCrew.
 *
 * Une IA branchée ici lit les séances du membre et peut lui écrire un
 * programme. Tout passe par cette adresse en JSON-RPC : c'est le protocole
 * MCP, transport « HTTP streamable », dans sa forme la plus simple — une
 * requête, une réponse. Pas de flux SSE, donc pas d'état à garder entre deux
 * appels, ce qui tombe bien pour une fonction serverless qui s'éteint entre
 * chacun.
 *
 * L'identité ne vient jamais des arguments : l'uid sort du jeton porté par
 * l'appel, et les outils ne reçoivent que lui. Un modèle finira toujours par
 * essayer de lire le compte d'un autre — la parade est qu'il n'y ait pas de
 * champ pour le demander.
 */

/** La version du protocole qu'on parle, si le client n'en impose pas une. */
const VERSION = '2025-06-18';
const VERSIONS_CONNUES = ['2025-06-18', '2025-03-26', '2024-11-05'];

interface Appel {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

function erreur(id: Appel['id'], code: number, message: string) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function resultat(id: Appel['id'], result: unknown) {
  return { jsonrpc: '2.0', id: id ?? null, result };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Mcp-Session-Id, MCP-Protocol-Version');
  res.setHeader('Access-Control-Expose-Headers', 'WWW-Authenticate, Mcp-Session-Id');
  if (req.method === 'OPTIONS') return res.status(204).end();

  // Le client ouvre parfois un flux d'événements avant de parler. On n'en
  // tient pas : il doit se rabattre sur la requête-réponse.
  if (req.method === 'GET' || req.method === 'DELETE') return res.status(405).end();
  if (req.method !== 'POST') return res.status(405).end();

  const hote = (req.headers['x-forwarded-host'] || req.headers.host) as string;
  const base = `${(req.headers['x-forwarded-proto'] as string) || 'https'}://${hote}`;

  const uid = await uidDuJetonMcp(req.headers.authorization as string | undefined);
  if (!uid) {
    /* L'en-tête dit où aller chercher un jeton. C'est lui qui déclenche
       l'inscription et la page d'autorisation chez le client : sans lui, il
       ne voit qu'un refus sec et abandonne. */
    res.setHeader(
      'WWW-Authenticate',
      `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource"`
    );
    return res.status(401).json(erreur(null, -32001, 'Autorisation requise'));
  }

  const appel = (req.body || {}) as Appel;
  const { id, method } = appel;

  try {
    if (method === 'initialize') {
      const demandee = (appel.params?.protocolVersion as string) || '';
      return res.status(200).json(resultat(id, {
        protocolVersion: VERSIONS_CONNUES.includes(demandee) ? demandee : VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'calicrew', title: 'CaliCrew', version: '1.0.0' },
        instructions:
          "Les outils agissent au nom du membre connecté. Avant d'écrire un programme, "
          + 'lis catalogue_exercices : seuls ses identifiants sont acceptés, et son unité '
          + "dit si une série se compte en répétitions ou en secondes.",
      }));
    }

    // Les notifications n'attendent pas de réponse, et n'en portent pas d'id.
    if (method && method.startsWith('notifications/')) return res.status(202).end();

    if (method === 'ping') return res.status(200).json(resultat(id, {}));

    if (method === 'tools/list') {
      return res.status(200).json(resultat(id, {
        tools: OUTILS.map((o) => ({
          name: o.name,
          title: o.title,
          description: o.description,
          inputSchema: o.inputSchema,
          annotations: { readOnlyHint: !o.ecrit, destructiveHint: false, openWorldHint: false },
        })),
      }));
    }

    if (method === 'tools/call') {
      const nom = String(appel.params?.name || '');
      const outil = outilParNom(nom);
      if (!outil) return res.status(200).json(erreur(id, -32602, `Outil inconnu : ${nom}`));

      const args = (appel.params?.arguments || {}) as Record<string, unknown>;
      try {
        const sortie = await outil.execute(uid, args);
        return res.status(200).json(resultat(id, {
          content: [{ type: 'text', text: JSON.stringify(sortie, null, 2) }],
          structuredContent: sortie,
        }));
      } catch (err) {
        /* Une erreur d'outil se rend dans le résultat et non en erreur
           JSON-RPC : le modèle doit pouvoir la lire et corriger son appel,
           alors qu'une erreur de protocole lui coupe la parole. */
        return res.status(200).json(resultat(id, {
          isError: true,
          content: [{ type: 'text', text: (err as Error).message || 'Échec de l\'outil' }],
        }));
      }
    }

    return res.status(200).json(erreur(id, -32601, `Méthode inconnue : ${method}`));
  } catch (err) {
    console.error('MCP :', err);
    return res.status(200).json(erreur(id, -32603, 'Erreur interne'));
  }
}
