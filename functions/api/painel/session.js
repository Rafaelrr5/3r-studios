import { json, autorizado } from '../../../lib/painel.js';
export async function onRequestGet({ request, env }) { return json({ entrou: await autorizado(request, env) }); }
