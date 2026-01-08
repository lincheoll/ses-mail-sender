import { promises as fs } from "fs";
import path from "path";
import ejs from "ejs";
import { Template } from "@/types";

const TEMPLATES_DIR = path.join(process.cwd(), "templates");

/**
 * Ensures the templates directory exists
 */
async function ensureTemplatesDir(): Promise<void> {
  try {
    await fs.access(TEMPLATES_DIR);
  } catch {
    await fs.mkdir(TEMPLATES_DIR, { recursive: true });
  }
}

/**
 * Extracts variable names from EJS template content
 */
function extractVariables(content: string): string[] {
  const regex = /<%=\s*(\w+)\s*%>/g;
  const variables = new Set<string>();
  let match;
  while ((match = regex.exec(content)) !== null) {
    variables.add(match[1]);
  }
  return Array.from(variables);
}

/**
 * Fills missing variables with empty strings to prevent EJS errors
 */
function fillMissingVariables(
  content: string,
  data: Record<string, unknown>
): Record<string, unknown> {
  const regex = /<%=\s*([a-zA-Z_$][\w$]*)\b/g;
  const filled = { ...data };

  let match;
  while ((match = regex.exec(content))) {
    const varName = match[1];
    if (!(varName in filled)) filled[varName] = "";
  }
  return filled;
}

/**
 * Lists all template names from the templates directory
 */
export async function listTemplates(): Promise<string[]> {
  await ensureTemplatesDir();
  const files = await fs.readdir(TEMPLATES_DIR);
  return files
    .filter((file) => file.endsWith(".html"))
    .map((file) => file.replace(".html", ""));
}

/**
 * Gets a template by name
 */
export async function getTemplate(name: string): Promise<Template | null> {
  await ensureTemplatesDir();
  const filePath = path.join(TEMPLATES_DIR, `${name}.html`);
  try {
    const content = await fs.readFile(filePath, "utf-8");
    return {
      name,
      content,
      variables: extractVariables(content),
    };
  } catch {
    return null;
  }
}

/**
 * Saves a template to the templates directory
 */
export async function saveTemplate(
  name: string,
  content: string
): Promise<void> {
  await ensureTemplatesDir();
  const safeName = name.replace(/[^a-zA-Z0-9\u3131-\uD79D_-]/g, "_");
  const filePath = path.join(TEMPLATES_DIR, `${safeName}.html`);
  await fs.writeFile(filePath, content, "utf-8");
}

/**
 * Deletes a template from the templates directory
 */
export async function deleteTemplate(name: string): Promise<boolean> {
  await ensureTemplatesDir();
  const filePath = path.join(TEMPLATES_DIR, `${name}.html`);
  try {
    await fs.unlink(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Renders an EJS template with the given data
 */
export function renderTemplate(
  content: string,
  data: Record<string, string>
): string {
  const candidates = [data, fillMissingVariables(content, data)];
  for (const candidate of candidates) {
    try {
      return ejs.render(content, candidate);
    } catch {
      continue;
    }
  }
  return content;
}
