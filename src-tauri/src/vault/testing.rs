use std::fs;

use super::Vault;

/// A small throwaway vault, different for each test.
pub fn temp_vault(name: &str) -> Vault {
    let root = std::env::temp_dir().join(format!("aether-test-{}-{name}", std::process::id()));
    let _ = fs::remove_dir_all(&root);
    fs::create_dir_all(root.join("sub")).unwrap();
    fs::create_dir_all(root.join(".obsidian")).unwrap();
    fs::write(root.join("a.md"), "uno\r\ndos\r\n").unwrap();
    fs::write(root.join("sub/B.md"), "Árbol").unwrap();
    fs::write(root.join(".obsidian/x.md"), "oculto").unwrap();
    fs::write(root.join("c.png"), "no").unwrap();
    Vault::new(root)
}
