type ApiRequest = {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
};

const OWNER = "juanix1";
const API = "https://api.github.com";

async function github(path: string, token?: string) {
  const response = await fetch(`${API}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "Project-Monitor",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!response.ok) {
    const message = response.status === 403
      ? "GitHub rate limit reached or access denied."
      : `GitHub returned ${response.status}.`;
    throw Object.assign(new Error(message), { status: response.status });
  }

  return response.json();
}

function fail(res: ApiResponse, error: unknown) {
  const status = typeof error === "object" && error && "status" in error
    ? Number((error as { status: number }).status) || 502
    : 502;
  res.status(status).json({
    error: error instanceof Error ? error.message : "GitHub request failed.",
  });
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const token = process.env.GITHUB_TOKEN;
  const actionValue = req.query?.action;
  const action = Array.isArray(actionValue) ? actionValue[0] : actionValue;

  try {
    if (action === "health") {
      return res.status(200).json({
        connected: true,
        owner: OWNER,
        access: token ? "authenticated" : "public-only",
        privateRepositoriesAvailable: Boolean(token),
      });
    }

    if (action === "repos") {
      let repositories;
      if (token) {
        const user = await github("/user", token);
        if (user.login?.toLowerCase() !== OWNER) {
          return res.status(403).json({ error: "The configured GitHub token does not belong to the expected account." });
        }
        repositories = await github(
          "/user/repos?visibility=all&affiliation=owner,collaborator,organization_member&sort=updated&per_page=100",
          token,
        );
      } else {
        repositories = await github(`/users/${OWNER}/repos?sort=updated&per_page=100`);
      }

      const data = repositories
        .filter((repo: any) => repo.owner?.login?.toLowerCase() === OWNER)
        .map((repo: any) => ({
          id: repo.id,
          name: repo.name,
          full_name: repo.full_name,
          html_url: repo.html_url,
          description: repo.description,
          language: repo.language,
          default_branch: repo.default_branch,
          updated_at: repo.updated_at,
          pushed_at: repo.pushed_at,
          private: repo.private,
          archived: repo.archived,
          stargazers_count: repo.stargazers_count,
          open_issues_count: repo.open_issues_count,
        }));

      res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
      return res.status(200).json({
        owner: OWNER,
        access: token ? "authenticated" : "public-only",
        repositories: data,
      });
    }

    if (action === "activity") {
      const repoValue = req.query?.repo;
      const repo = Array.isArray(repoValue) ? repoValue[0] : repoValue;
      if (!repo || !new RegExp(`^${OWNER}/[a-zA-Z0-9._-]+$`).test(repo)) {
        return res.status(400).json({ error: "Provide a valid repository in owner/name format." });
      }

      const [commits, pulls] = await Promise.all([
        github(`/repos/${repo}/commits?per_page=5`, token),
        github(`/repos/${repo}/pulls?state=all&per_page=5`, token),
      ]);

      const events = [
        ...commits.map((item: any) => ({
          id: `commit-${item.sha}`,
          type: "commit",
          title: item.commit?.message?.split("\n")[0] || "Commit",
          actor: item.author?.login || item.commit?.author?.name || "Contributor",
          date: item.commit?.author?.date || item.commit?.committer?.date,
          url: item.html_url,
          repository: repo,
        })),
        ...pulls.map((item: any) => ({
          id: `pull-${item.id}`,
          type: "pull_request",
          title: item.title,
          actor: item.user?.login || "Contributor",
          date: item.updated_at || item.created_at,
          url: item.html_url,
          state: item.merged_at ? "merged" : item.state,
          repository: repo,
        })),
      ].sort((a: any, b: any) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());

      res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=180");
      return res.status(200).json({ repository: repo, events: events.slice(0, 8) });
    }

    return res.status(400).json({ error: "Unknown action. Use repos, activity or health." });
  } catch (error) {
    return fail(res, error);
  }
}
