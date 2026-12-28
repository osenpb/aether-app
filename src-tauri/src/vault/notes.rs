//! Reading, saving and searching the text of notes.

use std::fs;

use super::{Error, Result, Vault};

const SEARCH_LIMIT: usize = 100;

impl Vault {
    pub fn read(&self, rel: &str) -> Result<String> {
        Ok(fs::read_to_string(self.resolve_note(rel)?)?)
    }

    /// Saves `text` only if the file still holds `base`, so edits made elsewhere
    /// (Obsidian, git, sync) are never overwritten. Returns what was written,
    /// which keeps the line endings the file already had.
    pub fn save(&self, rel: &str, text: &str, base: &str) -> Result<String> {
        let path = self.resolve_note(rel)?;
        if !fs::read_to_string(&path).is_ok_and(|current| current == base) {
            return Err(Error::Conflict);
        }
        let unix = text.replace("\r\n", "\n");
        let out = if base.contains("\r\n") {
            unix.replace('\n', "\r\n")
        } else {
            unix
        };
        // Write aside and rename, so a crash cannot leave a half-written note.
        let tmp = path.with_extension("md.aether-tmp");
        fs::write(&tmp, &out)?;
        if let Err(error) = fs::rename(&tmp, &path) {
            // The note is intact; the leftover is only ours to clean up.
            let _ = fs::remove_file(&tmp);
            return Err(error.into());
        }
        Ok(out)
    }

    /// Notes whose path or content contains `query`, ignoring case.
    pub fn search(&self, query: &str) -> Result<Vec<String>> {
        let query = query.to_lowercase();
        let matches = |rel: &String| rel.to_lowercase().contains(&query) || self.mentions(rel, &query);
        Ok(self
            .list()?
            .notes
            .into_iter()
            .filter(matches)
            .take(SEARCH_LIMIT)
            .collect())
    }

    /// Every note whose content contains `needle`, ignoring case. No limit: link
    /// updates must reach all of them.
    pub fn containing(&self, needle: &str) -> Result<Vec<String>> {
        let needle = needle.to_lowercase();
        Ok(self
            .list()?
            .notes
            .into_iter()
            .filter(|rel| self.mentions(rel, &needle))
            .collect())
    }

    fn mentions(&self, rel: &str, lowercase: &str) -> bool {
        self.read(rel)
            .is_ok_and(|text| text.to_lowercase().contains(lowercase))
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::super::{Error, testing::temp_vault};

    #[test]
    fn save_keeps_crlf() {
        let vault = temp_vault("crlf");
        let written = vault.save("a.md", "uno\ntres\n", "uno\r\ndos\r\n").unwrap();
        assert_eq!(written, "uno\r\ntres\r\n");
        assert_eq!(vault.read("a.md").unwrap(), written);
        assert!(!vault.root().join("a.md.aether-tmp").exists());
    }

    #[test]
    fn save_never_overwrites_outside_changes() {
        let vault = temp_vault("conflict");
        fs::write(vault.root().join("a.md"), "cambiado fuera").unwrap();
        assert!(matches!(
            vault.save("a.md", "mío", "uno\r\ndos\r\n"),
            Err(Error::Conflict)
        ));
        assert_eq!(vault.read("a.md").unwrap(), "cambiado fuera");
    }

    #[test]
    fn save_does_not_recreate_a_deleted_note() {
        let vault = temp_vault("deleted");
        fs::remove_file(vault.root().join("a.md")).unwrap();
        assert!(matches!(vault.save("a.md", "x", "uno"), Err(Error::Conflict)));
        assert!(!vault.root().join("a.md").exists());
    }

    #[test]
    fn search_ignores_case_and_keeps_accents() {
        let vault = temp_vault("search");
        assert_eq!(vault.search("árbol").unwrap(), ["sub/B.md"]);
        assert_eq!(vault.containing("DOS").unwrap(), ["a.md"]);
    }
}
