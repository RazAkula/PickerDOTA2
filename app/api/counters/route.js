import { NextResponse } from "next/server";
import { getCounters } from "@/lib/counters";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const enemy = Array.isArray(body.enemy) ? body.enemy : [];
  const allies = Array.isArray(body.allies) ? body.allies : [];

  const results = getCounters(enemy, allies, 10);

  return NextResponse.json({ results });
}
