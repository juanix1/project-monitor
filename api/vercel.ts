const API = "https://api.vercel.com";

type ApiRequest = { method?: string };
type ApiResponse = {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const token = process.env.VERCEL_TOKEN;
  const teamId = process.env.VERCEL_TEAM_ID;
  if (!token || !teamId) {
    return res.status(503).json({
      configured: false,
      error: "Add VERCEL_TOKEN and VERCEL_TEAM_ID as server-side environment variables.",
      deployments: [],
    });
  }

  try {
    const projectResponse = await fetch(`${API}/v9/projects?teamId=${encodeURIComponent(teamId)}&limit=100`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
    if (!projectResponse.ok) {
      return res.status(projectResponse.status).json({ error: `Vercel projects request failed (${projectResponse.status}).`, deployments: [] });
    }

    const projectPayload = await projectResponse.json();
    const projects = (projectPayload.projects ?? [])
      .filter((project: any) => project.link?.type === "github" && project.link?.org?.toLowerCase() === "juanix1")
      .slice(0, 30);

    const deployments = await Promise.all(projects.map(async (project: any) => {
      try {
        const query = new URLSearchParams({
          projectId: project.id,
          teamId,
          limit: "1",
        });
        const response = await fetch(`${API}/v6/deployments?${query.toString()}`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        });
        if (!response.ok) return null;
        const payload = await response.json();
        const deployment = payload.deployments?.[0];
        if (!deployment) return null;
        return {
          id: deployment.uid ?? deployment.id,
          projectName: project.name,
          repository: project.link.repo,
          state: deployment.readyState ?? deployment.state ?? "UNKNOWN",
          target: deployment.target ?? "preview",
          url: deployment.url ? `https://${deployment.url}` : null,
          createdAt: deployment.createdAt ?? deployment.created,
          branch: deployment.meta?.githubCommitRef ?? null,
          commit: deployment.meta?.githubCommitSha ?? null,
        };
      } catch {
        return null;
      }
    }));

    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
    return res.status(200).json({
      configured: true,
      deployments: deployments.filter(Boolean).sort((a: any, b: any) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0)),
    });
  } catch {
    return res.status(502).json({ error: "Unable to read Vercel deployment status.", deployments: [] });
  }
}
