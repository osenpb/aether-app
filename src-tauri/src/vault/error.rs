use serde::{Serialize, Serializer};

/// What can go wrong. The interface receives the message as text; `conflict` and
/// `exists` are codes it reacts to.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("conflict")]
    Conflict,
    #[error("exists")]
    Exists,
    #[error("no hay vault abierto")]
    NoVault,
    #[error("no es una carpeta: {0}")]
    NotAFolder(String),
    #[error("ruta no válida: {0}")]
    InvalidPath(String),
    #[error("no es una nota: {0}")]
    NotANote(String),
    #[error("no se puede mover una carpeta dentro de sí misma")]
    IntoItself,
    #[error("no se puede cambiar la extensión de una nota")]
    ExtensionChange,
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error(transparent)]
    Trash(#[from] trash::Error),
}

impl Serialize for Error {
    fn serialize<S: Serializer>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error> {
        serializer.collect_str(self)
    }
}

pub type Result<T> = std::result::Result<T, Error>;
