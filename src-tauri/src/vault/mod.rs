//! File access to the vault. Plain `.md` files are the only source of truth.
//!
//! Every path received from outside is relative, with `/`, and goes through
//! [`Vault::resolve`] before touching the disk.

mod error;
mod files;
mod notes;
mod settings;
#[cfg(test)]
mod testing;

use std::path::{Component, Path, PathBuf};

pub use error::{Error, Result};
pub use files::Entries;

#[derive(Clone, Debug)]
pub struct Vault {
    root: PathBuf,
}

impl Vault {
    pub fn new(root: PathBuf) -> Self {
        Self { root }
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    /// Rejects anything that could leave the vault or reach a hidden folder.
    fn resolve(&self, rel: &str) -> Result<PathBuf> {
        let path = Path::new(rel);
        let visible = path.components().all(|part| match part {
            Component::Normal(name) => !name.to_string_lossy().starts_with('.'),
            _ => false,
        });
        if rel.is_empty() || !visible {
            return Err(Error::InvalidPath(rel.to_owned()));
        }
        Ok(self.root.join(path))
    }

    fn resolve_note(&self, rel: &str) -> Result<PathBuf> {
        if !is_note(rel) {
            return Err(Error::NotANote(rel.to_owned()));
        }
        self.resolve(rel)
    }
}

fn is_note(name: &str) -> bool {
    Path::new(name)
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("md"))
}

#[cfg(test)]
mod tests {
    use super::testing::temp_vault;

    #[test]
    fn rejects_paths_outside_the_vault() {
        let vault = temp_vault("paths");
        for bad in [
            "",
            "../x.md",
            "sub/../../x.md",
            "C:/x.md",
            "/x.md",
            ".obsidian/x.md",
        ] {
            assert!(vault.resolve(bad).is_err(), "{bad}");
        }
        assert!(vault.resolve_note("c.png").is_err());
    }
}
