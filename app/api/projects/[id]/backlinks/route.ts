import { currentUser } from "@/server/auth";
import { getProject } from "@/server/db";
import { publicBacklinks } from "@/server/backlink-index";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = { "Cache-Control": "private, no-store" };
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in required." }, { status: 401, headers });
  const project = getProject((await params).id, user.id);
  if (!project) return Response.json({ error: "Project not found." }, { status: 404, headers });
  return Response.json({ data: publicBacklinks(project.origin) }, { headers });
}
