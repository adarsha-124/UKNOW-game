import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.46.1';
import { decideBotAction } from '../../../src/engine/bot.ts';
import {
  addOrReconnectPlayer,
  applyGameAction,
  createLobbyState,
  resolveExpiredTurn,
  sanitizeStateForPlayer,
} from '../../../src/engine/rules.ts';
import type { ClientAction, GameMode, ServerGameState } from '../../../src/engine/types.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    const authHeader = req.headers.get('Authorization') ?? '';
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse({ error: 'Unauthorized: enable Supabase Anonymous Auth.' }, 401);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const body = await req.json();
    const operation = body.operation as 'CREATE_OR_JOIN' | 'JOIN' | 'ACTION' | 'TICK';
    const roomCode = String(body.roomCode ?? '').trim().toUpperCase();
    const playerName = String(body.playerName ?? 'Player').trim().slice(0, 18);

    if (!roomCode) {
      return jsonResponse({ error: 'Missing roomCode.' }, 400);
    }

    const persistState = async (state: ServerGameState) => {
      // Shared public_state redacts private Color Roulette cards from everyone
      const sharedSanitized = sanitizeStateForPlayer(state, '__public__');
      const { myPlayerId: _sm, myHand: _sh, ...sharedPublicState } = sharedSanitized;

      // Caller-specific view includes private hand and private Roulette reveal if caller is victim
      const callerSanitized = sanitizeStateForPlayer(state, user.id);
      const { myPlayerId: _cm, myHand: callerHand, ...callerPublicState } = callerSanitized;

      await admin.from('uknow_rooms').upsert({
        room_code: state.roomCode,
        public_state: sharedPublicState,
        server_state: state,
        revision: state.revision,
        updated_at: new Date().toISOString(),
      });

      const handRows = state.players
        .filter((p) => !p.isBot)
        .map((p) => ({
          room_code: state.roomCode,
          player_id: p.id,
          hand: p.hand,
          updated_at: new Date().toISOString(),
        }));

      if (handRows.length > 0) {
        await admin.from('uknow_hands').upsert(handRows, {
          onConflict: 'room_code,player_id',
        });
      }

      return { publicState: callerPublicState, hand: callerHand };
    };

    const { data: existingRow } = await admin
      .from('uknow_rooms')
      .select('server_state')
      .eq('room_code', roomCode)
      .maybeSingle();

    let serverState: ServerGameState | null =
      (existingRow?.server_state as ServerGameState | undefined) ?? null;

    if (operation === 'CREATE_OR_JOIN') {
      const gameMode: GameMode = body.gameMode === 'two-side' ? 'two-side' : 'zero-mercy';
      if (!serverState) {
        serverState = createLobbyState(roomCode, user.id, playerName, gameMode);
      } else {
        const res = addOrReconnectPlayer(serverState, user.id, playerName);
        if (res.error) return jsonResponse({ error: res.error }, 400);
        serverState = res.state;
      }
      const saved = await persistState(serverState);
      return jsonResponse(saved);
    }

    if (!serverState) {
      return jsonResponse({ error: `Room ${roomCode} not found.` }, 404);
    }

    if (operation === 'JOIN') {
      const res = addOrReconnectPlayer(serverState, user.id, playerName);
      if (res.error) return jsonResponse({ error: res.error }, 400);
      serverState = res.state;
      const saved = await persistState(serverState);
      return jsonResponse(saved);
    }

    if (operation === 'ACTION') {
      const action = body.action as ClientAction;
      const res = applyGameAction(serverState, user.id, action);
      if (res.error) return jsonResponse({ error: res.error }, 400);
      serverState = res.state;
      const saved = await persistState(serverState);
      return jsonResponse(saved);
    }

    if (operation === 'TICK') {
      const now = Date.now();
      const expired = resolveExpiredTurn(serverState, Math.random, now);
      if (expired) {
        serverState = expired;
        const saved = await persistState(serverState);
        return jsonResponse(saved);
      }

      const botMove = decideBotAction(serverState);
      if (botMove) {
        const res = applyGameAction(serverState, botMove.botId, botMove.action, Math.random, now);
        if (!res.error) {
          serverState = res.state;
          const saved = await persistState(serverState);
          return jsonResponse(saved);
        }
      }

      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Unknown operation.' }, 400);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Internal error' }, 500);
  }
});
