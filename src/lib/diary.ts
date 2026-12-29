// Where the log of a day lives: the top folder called "Bitácora…", or a new one.
export function diaryPath(folders: string[], date: Date) {
  const folder = folders.find((f) => !f.includes("/") && /^(\d+\s*-\s*)?bit[aá]cora/i.test(f)) ?? "Bitácora";
  return { folder, path: `${folder}/${date.toLocaleDateString("sv")}.md` };
}

export const DIARY_TEXT = "## Qué hice\n\n- \n\n## Problemas\n\n## Qué sigue\n\n- [ ] \n";
