const HISTORY_KEY = 'syntax0_projects';
const MAX_PROJECTS = 50;

export interface SavedProject {
  id: string;
  title: string;
  prompt: string;
  html: string;
  createdAt: number;
}

export function getProjects(): SavedProject[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveProject(prompt: string, html: string): SavedProject {
  const project: SavedProject = {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: prompt.slice(0, 48) + (prompt.length > 48 ? '…' : ''),
    prompt,
    html,
    createdAt: Date.now(),
  };
  const projects = getProjects();
  projects.unshift(project);
  const trimmed = projects.slice(0, MAX_PROJECTS);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    /* noop */
  }
  return project;
}

export function deleteProject(id: string): SavedProject[] {
  const projects = getProjects().filter((p) => p.id !== id);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(projects));
  } catch {
    /* noop */
  }
  return projects;
}

export function clearProjects() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* noop */
  }
}
