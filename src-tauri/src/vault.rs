//! File access to the vault. Plain `.md` files are the only source of truth.

use std::{
    fs,
    path::{Component, Path, PathBuf},
};

pub const CONFLICT: &str = "conflict";

/// Resolves a note path relative to the vault, rejecting anything that could leave it.
fn resolve(root: &Path, rel: &str) -> Result<PathBuf, String> {
    let path = Path::new(rel);
    let inside = path.components().all(|c| match c {
        Component::Normal(part) => !part.to_string_lossy().starts_with('.'),
        _ => false,
    });
    if !inside || !is_note(rel) {
        return Err(format!("ruta no válida: {rel}"));
    }
    Ok(root.join(path))
}

fn is_note(name: &str) -> bool {
    name.to_lowercase().ends_with(".md")
}

/// Relative paths, with `/`, of every note. Hidden folders and links are skipped.
pub fn list(root: &Path) -> Result<Vec<String>, String> {
    fn walk(root: &Path, dir: &Path, out: &mut Vec<String>) {
        let Ok(entries) = fs::read_dir(dir) else { return };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            let Ok(kind) = entry.file_type() else { continue };
            if name.starts_with('.') {
                continue;
            }
            if kind.is_dir() {
                walk(root, &entry.path(), out);
            } else if kind.is_file() && is_note(&name) {
                if let Ok(rel) = entry.path().strip_prefix(root) {
                    out.push(rel.to_string_lossy().replace('\\', "/"));
                }
            }
        }
    }
    if !root.is_dir() {
        return Err(format!("no es una carpeta: {}", root.display()));
    }
    let mut out = Vec::new();
    walk(root, root, &mut out);
    out.sort_by_key(|p| p.to_lowercase());
    Ok(out)
}

pub fn read(root: &Path, rel: &str) -> Result<String, String> {
    fs::read_to_string(resolve(root, rel)?).map_err(|e| e.to_string())
}

/// Saves `text` only if the file still holds `base`, so edits made elsewhere
/// (Obsidian, git, sync) are never overwritten. Returns what was written, which
/// keeps the line endings the file already had.
pub fn save(root: &Path, rel: &str, text: &str, base: &str) -> Result<String, String> {
    let path = resolve(root, rel)?;
    let current = fs::read_to_string(&path).map_err(|_| CONFLICT.to_string())?;
    if current != base {
        return Err(CONFLICT.into());
    }
    let unix = text.replace("\r\n", "\n");
    let out = if base.contains("\r\n") { unix.replace('\n', "\r\n") } else { unix };
    // Write aside and rename, so a crash cannot leave a half-written note.
    let tmp = path.with_extension("md.aether-tmp");
    fs::write(&tmp, &out).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e.to_string()
    })?;
    Ok(out)
}

/// Notes whose path or content contains `query`, ignoring case.
pub fn search(root: &Path, query: &str) -> Result<Vec<String>, String> {
    let query = query.to_lowercase();
    Ok(list(root)?
        .into_iter()
        .filter(|rel| {
            rel.to_lowercase().contains(&query)
                || read(root, rel).is_ok_and(|text| text.to_lowercase().contains(&query))
        })
        .take(100)
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_vault(name: &str) -> PathBuf {
        let root = std::env::temp_dir().join(format!("aether-test-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(root.join("sub")).unwrap();
        fs::create_dir_all(root.join(".obsidian")).unwrap();
        fs::write(root.join("a.md"), "uno\r\ndos\r\n").unwrap();
        fs::write(root.join("sub/B.md"), "Árbol").unwrap();
        fs::write(root.join(".obsidian/x.md"), "oculto").unwrap();
        fs::write(root.join("c.png"), "no").unwrap();
        root
    }

    #[test]
    fn lists_only_visible_notes() {
        let root = temp_vault("list");
        assert_eq!(list(&root).unwrap(), ["a.md", "sub/B.md"]);
    }

    #[test]
    fn rejects_paths_outside_the_vault() {
        let root = temp_vault("paths");
        for bad in ["../x.md", "sub/../../x.md", "C:/x.md", "/x.md", ".obsidian/x.md", "c.png"] {
            assert!(read(&root, bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn save_keeps_crlf() {
        let root = temp_vault("crlf");
        let written = save(&root, "a.md", "uno\ntres\n", "uno\r\ndos\r\n").unwrap();
        assert_eq!(written, "uno\r\ntres\r\n");
        assert_eq!(read(&root, "a.md").unwrap(), written);
        assert!(!root.join("a.md.aether-tmp").exists());
    }

    #[test]
    fn save_never_overwrites_outside_changes() {
        let root = temp_vault("conflict");
        fs::write(root.join("a.md"), "cambiado fuera").unwrap();
        assert_eq!(save(&root, "a.md", "mío", "uno\r\ndos\r\n").unwrap_err(), CONFLICT);
        assert_eq!(read(&root, "a.md").unwrap(), "cambiado fuera");
    }

    #[test]
    fn save_does_not_recreate_a_deleted_note() {
        let root = temp_vault("deleted");
        fs::remove_file(root.join("a.md")).unwrap();
        assert_eq!(save(&root, "a.md", "x", "uno").unwrap_err(), CONFLICT);
        assert!(!root.join("a.md").exists());
    }

    #[test]
    fn search_ignores_case_and_accents_are_kept() {
        let root = temp_vault("search");
        assert_eq!(search(&root, "árbol").unwrap(), ["sub/B.md"]);
    }
}
