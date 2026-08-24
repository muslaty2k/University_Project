import { NextResponse } from "next/server";
import { all } from "@/lib/db";

export async function GET() {
  const rows = all(
    "SELECT name, code, building, capacity, active FROM venues ORDER BY name"
  );
  return NextResponse.json({ count: rows.length, results: rows });
}
