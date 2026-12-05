import { NextResponse } from "next/server";
import { signOut } from "@/lib/account";

export async function POST() {
  await signOut();
  return NextResponse.json({ ok: true });
}
