import { NextRequest, NextResponse } from "next/server";
import { getTemplate, saveTemplate, deleteTemplate } from "@/lib/template";

interface Params {
  params: Promise<{ name: string }>;
}

/**
 * GET /api/templates/[name] - Get a template by name
 */
export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const { name } = await params;
    const template = await getTemplate(name);

    if (!template) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(template);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * PUT /api/templates/[name] - Update a template
 */
export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const { name } = await params;
    const { content } = await request.json();

    if (!content) {
      return NextResponse.json(
        { error: "content is required" },
        { status: 400 }
      );
    }

    await saveTemplate(name, content);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * DELETE /api/templates/[name] - Delete a template
 */
export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const { name } = await params;
    const deleted = await deleteTemplate(name);

    if (!deleted) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
