import { NextResponse } from "next/server";
import { getGameStateAsync, updateGameStateAsync } from "@/lib/session-store";
import type { GameState } from "@/types/game";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await getGameStateAsync();
  return NextResponse.json(state);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      type?: string;
      payload?: Partial<GameState>;
    };

    if (body?.type === "SET_STATE" && body.payload) {
      const next = await updateGameStateAsync((prev) => ({
        ...prev,
        ...body.payload,
      }));
      return NextResponse.json(next);
    }

    if (body?.type === "RESET_SCORES") {
      const next = await updateGameStateAsync((prev) => ({
        ...prev,
        participants: prev.participants.map((p) => ({ ...p, score: 0 })),
      }));
      return NextResponse.json(next);
    }

    if (body?.type === "PLAYBACK" && body.payload?.playback) {
      const next = await updateGameStateAsync((prev) => ({
        ...prev,
        playback: body.payload!.playback!,
      }));
      return NextResponse.json(next);
    }

    // Fallback: si mandan un objeto parcial sin "type", lo mezcla con el estado actual
    const next = await updateGameStateAsync((prev) => ({
      ...prev,
      ...(body.payload ?? (body as Partial<GameState>)),
    }));
    return NextResponse.json(next);
  } catch {
    return NextResponse.json(
      { error: "No se pudo actualizar el estado de la sesión." },
      { status: 400 }
    );
  }
}
