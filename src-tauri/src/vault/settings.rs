//! Aether's own file inside the vault, so settings travel with the notes.

use std::{fs, io::ErrorKind, path::PathBuf};

use super::{Result, Vault};

impl Vault {
    fn settings_file(&self) -> PathBuf {
        self.root.join(".aether").join("settings.json")
    }

    /// The saved settings, or None if there are none yet.
    pub fn read_settings(&self) -> Result<Option<String>> {
        match fs::read_to_string(self.settings_file()) {
            Ok(text) => Ok(Some(text)),
            Err(error) if error.kind() == ErrorKind::NotFound => Ok(None),
            Err(error) => Err(error.into()),
        }
    }

    pub fn write_settings(&self, text: &str) -> Result<()> {
        let file = self.settings_file();
        fs::create_dir_all(self.root.join(".aether"))?;
        let tmp = file.with_extension("json.tmp");
        fs::write(&tmp, text)?;
        Ok(fs::rename(tmp, file)?)
    }
}

#[cfg(test)]
mod tests {
    use super::super::testing::temp_vault;

    #[test]
    fn settings_round_trip_and_stay_hidden() {
        let vault = temp_vault("settings");
        assert_eq!(vault.read_settings().unwrap(), None);
        vault.write_settings("{}").unwrap();
        vault.write_settings("{\"a\":1}").unwrap();
        assert_eq!(vault.read_settings().unwrap().unwrap(), "{\"a\":1}");
        assert!(
            !vault
                .list()
                .unwrap()
                .assets
                .iter()
                .any(|path| path.contains("settings"))
        );
    }
}
