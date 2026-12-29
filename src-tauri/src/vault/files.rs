//! Listing, creating, renaming and deleting.

use std::{fs, io::ErrorKind, path::Path};

use super::{Error, Result, Vault, is_note};

/// Relative paths, with `/`, of everything visible in the vault.
#[derive(Debug, Default, serde::Serialize)]
pub struct Entries {
    pub notes: Vec<String>,
    pub folders: Vec<String>,
    /// Other files, such as the images notes embed.
    pub assets: Vec<String>,
}

impl Entries {
    /// Hidden entries and links are skipped.
    fn collect(&mut self, root: &Path, dir: &Path) {
        let Ok(found) = fs::read_dir(dir) else { return };
        for entry in found.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            let Ok(kind) = entry.file_type() else { continue };
            if name.starts_with('.') || name.ends_with(".aether-tmp") {
                continue;
            }
            let path = entry.path();
            let Ok(rel) = path.strip_prefix(root) else {
                continue;
            };
            let rel = rel.to_string_lossy().replace('\\', "/");
            if kind.is_dir() {
                self.folders.push(rel);
                self.collect(root, &path);
            } else if kind.is_file() {
                if is_note(&name) {
                    &mut self.notes
                } else {
                    &mut self.assets
                }
                .push(rel);
            }
        }
    }
}

impl Vault {
    pub fn list(&self) -> Result<Entries> {
        if !self.root.is_dir() {
            return Err(Error::NotAFolder(self.root.display().to_string()));
        }
        let mut entries = Entries::default();
        entries.collect(&self.root, &self.root);
        for list in [&mut entries.notes, &mut entries.folders, &mut entries.assets] {
            list.sort_by_key(|path| path.to_lowercase());
        }
        Ok(entries)
    }

    /// Creates an empty note; never touches an existing one.
    pub fn create_note(&self, rel: &str) -> Result<()> {
        let path = self.resolve_note(rel)?;
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        match fs::OpenOptions::new().write(true).create_new(true).open(path) {
            Ok(_) => Ok(()),
            Err(error) if error.kind() == ErrorKind::AlreadyExists => Err(Error::Exists),
            Err(error) => Err(error.into()),
        }
    }

    /// Adds an attachment. Notes are not written this way and nothing is ever replaced.
    pub fn add_asset(&self, rel: &str, bytes: &[u8]) -> Result<()> {
        if super::is_note(rel) {
            return Err(Error::InvalidPath(rel.to_owned()));
        }
        let path = self.resolve(rel)?;
        match fs::OpenOptions::new().write(true).create_new(true).open(path) {
            Ok(mut file) => Ok(std::io::Write::write_all(&mut file, bytes)?),
            Err(error) if error.kind() == ErrorKind::AlreadyExists => Err(Error::Exists),
            Err(error) => Err(error.into()),
        }
    }

    pub fn create_folder(&self, rel: &str) -> Result<()> {
        let path = self.resolve(rel)?;
        if path.exists() {
            return Err(Error::Exists);
        }
        Ok(fs::create_dir_all(path)?)
    }

    /// Renames or moves a note, folder or file without ever replacing another one.
    pub fn rename(&self, from: &str, to: &str) -> Result<()> {
        let source = self.resolve(from)?;
        let target = self.resolve(to)?;
        // Windows ignores case, so "a" -> "A" finds itself.
        if target.exists() && from.to_lowercase() != to.to_lowercase() {
            return Err(Error::Exists);
        }
        if source.is_dir() && format!("{to}/").starts_with(&format!("{from}/")) {
            return Err(Error::IntoItself);
        }
        if source.is_file() && is_note(from) != is_note(to) {
            return Err(Error::ExtensionChange);
        }
        Ok(fs::rename(source, target)?)
    }

    /// Sends a note, folder or file to the recycle bin.
    pub fn delete(&self, rel: &str) -> Result<()> {
        Ok(trash::delete(self.resolve(rel)?)?)
    }

    pub fn read_bytes(&self, rel: &str) -> Result<Vec<u8>> {
        Ok(fs::read(self.resolve(rel)?)?)
    }
}

#[cfg(test)]
mod tests {
    use super::super::{Error, testing::temp_vault};

    #[test]
    fn assets_are_added_once_and_never_as_notes() {
        let vault = temp_vault("assets");
        vault.add_asset("sub/x.bin", b"uno").unwrap();
        assert!(matches!(vault.add_asset("sub/x.bin", b"dos"), Err(Error::Exists)));
        assert_eq!(vault.read_bytes("sub/x.bin").unwrap(), b"uno");
        assert!(vault.add_asset("sub/n.md", b"x").is_err());
        assert!(vault.add_asset("../x.bin", b"x").is_err());
    }

    #[test]
    fn lists_only_visible_entries() {
        let entries = temp_vault("list").list().unwrap();
        assert_eq!(entries.notes, ["a.md", "sub/B.md"]);
        assert_eq!(entries.folders, ["sub"]);
        assert_eq!(entries.assets, ["c.png"]);
    }

    #[test]
    fn create_and_rename_never_replace() {
        let vault = temp_vault("create");
        vault.create_note("new/n.md").unwrap();
        assert!(matches!(vault.create_note("a.md"), Err(Error::Exists)));
        assert!(matches!(vault.rename("new/n.md", "a.md"), Err(Error::Exists)));
        assert_eq!(vault.read("a.md").unwrap(), "uno\r\ndos\r\n");
        vault.rename("a.md", "A.md").unwrap();
        assert_eq!(vault.list().unwrap().notes[0], "A.md");
        assert!(matches!(
            vault.rename("sub", "sub/dentro"),
            Err(Error::IntoItself)
        ));
        assert!(matches!(
            vault.rename("A.md", "A.txt"),
            Err(Error::ExtensionChange)
        ));
        assert!(vault.rename("A.md", "../A.md").is_err());
        assert!(vault.delete(".obsidian/x.md").is_err());
    }
}
