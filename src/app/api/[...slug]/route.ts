import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
function unknown() {
  return NextResponse.json({ error: "unknown" }, { status: 404 });
}
export async function GET() {
  return unknown();
}
export async function POST() {
  return unknown();
}
export async function PUT() {
  return unknown();
}
export async function PATCH() {
  return unknown();
}
export async function DELETE() {
  return unknown();
}
