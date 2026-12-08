use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System};
use std::fs;
use std::path::PathBuf;
use base64::{Engine as _, engine::general_purpose};
use std::sync::Mutex;

pub struct LcuInfo {
    pub pid: u32,
    pub port: u16,
    pub token: String,
}

/// Reuse a single System instance across calls — avoids allocating a new one every 2 seconds.
static SYS: Mutex<Option<System>> = Mutex::new(None);

fn find_lcu_exe() -> Option<PathBuf> {
    let mut system = SYS.lock().unwrap_or_else(|e| e.into_inner());
    if system.is_none() {
        *system = Some(System::new().ok()?);
    }
    let sys = system.as_mut()?;
    sys.refresh_processes_specifics(
        ProcessesToUpdate::All,
        true,
        ProcessRefreshKind::default().with_exe(sysinfo::UpdateKind::Always),
    );
    sys.processes().values().find(|p| {
        let name = p.name().to_string_lossy().to_lowercase();
        matches!(name.as_str(), "leagueclientux.exe" | "leagueclient.exe" | "leagueclientux" | "leagueclient")
    }).and_then(|p| p.exe().map(|e| e.to_path_buf()))
}

pub fn find_lcu_info() -> Option<LcuInfo> {
    // If process discovery is unavailable, still check the usual install paths.
    if let Some(exe) = find_lcu_exe() {
        if let Some(install_dir) = exe.parent() {
            if let Some(info) = read_lockfile(&install_dir.join("lockfile")) {
                return Some(info);
            }
        }
    }

    // Fallback: common install paths
    let mut fallbacks = vec![
        PathBuf::from("C:\\Riot Games\\League of Legends\\lockfile"),
        PathBuf::from("/Applications/League of Legends.app/Contents/LoL/lockfile"),
    ];
    if let Ok(home) = std::env::var("HOME") {
        fallbacks.push(PathBuf::from(format!(
            "{}/Applications/League of Legends.app/Contents/LoL/lockfile",
            home
        )));
    }
    for path in &fallbacks {
        if let Some(info) = read_lockfile(path) {
            return Some(info);
        }
    }

    None
}

fn read_lockfile(path: &std::path::Path) -> Option<LcuInfo> {
    let contents = fs::read_to_string(path).ok()?;
    parse_lockfile(&contents)
}

pub fn parse_lockfile(contents: &str) -> Option<LcuInfo> {
    let mut fields = contents.trim_end().split(':');
    let process = fields.next()?;
    let pid: u32 = fields.next()?.parse().ok()?;
    let port: u16 = fields.next()?.parse().ok()?;
    let token = fields.next()?;
    if process.is_empty() || pid == 0 || port == 0 || token.is_empty()
        || !token.bytes().all(|byte| byte.is_ascii_graphic())
        || fields.next()? != "https" || fields.next().is_some()
    {
        return None;
    }
    Some(LcuInfo { pid, port, token: token.to_owned() })
}

pub fn get_auth_header(token: &str) -> String {
    let auth = format!("riot:{}", token);
    format!("Basic {}", general_purpose::STANDARD.encode(auth))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_lockfile_fields() {
        let info = parse_lockfile("LeagueClient:42:2999:example:https\r\n").unwrap();
        assert_eq!((info.pid, info.port, info.token.as_str()), (42, 2999, "example"));
        for invalid in [
            "LeagueClient:42:2999",
            "LeagueClient:abc:2999:example:https",
            "LeagueClient:42:65536:example:https",
            "LeagueClient:42:0:example:https",
            "LeagueClient:42:2999::https",
            "LeagueClient:42:2999:ex ample:https",
            "LeagueClient:42:2999:example:http",
            "LeagueClient:42:2999:example:https:extra",
        ] {
            assert!(parse_lockfile(invalid).is_none());
        }
    }
}
