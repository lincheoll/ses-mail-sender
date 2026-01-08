import { NextRequest, NextResponse } from "next/server";
import { renderTemplate } from "@/lib/template";

/**
 * POST /api/preview - Render a template with sample data
 */
export async function POST(request: NextRequest) {
  try {
    const { template, data } = await request.json();

    if (!template) {
      return NextResponse.json(
        { error: "template is required" },
        { status: 400 }
      );
    }

    const rendered = renderTemplate(template, data || {});
    return NextResponse.json({ html: rendered });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
