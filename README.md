# League Profile Tool

League Profile Tool is a desktop app for customizing your League of Legends profile. It connects to the running client to change your icon, background, challenge tokens, and chat bio.

[![Latest release](https://img.shields.io/github/v/release/lenny-ts/league_profile_tool?style=flat-square&label=Release&color=C89B3C)](https://github.com/lenny-ts/league_profile_tool/releases/latest)
[![Downloads](https://img.shields.io/endpoint?url=https://downloadsbadge.duckdns.org/downloads&style=flat-square)](https://github.com/lenny-ts/league_profile_tool/releases)
[![Watch feature demos](https://img.shields.io/badge/Watch-Feature%20demos-0E7490?style=flat-square)](https://lenny-ts.github.io/league_profile_tool/#showcase)
[![Get help on Discord](https://img.shields.io/badge/Help-Discord-5865F2?style=flat-square&logo=discord&logoColor=white)](https://discord.gg/CcaARTSdz5)

[![CI status](https://img.shields.io/github/actions/workflow/status/lenny-ts/league_profile_tool/ci.yml?branch=main&style=flat-square&label=CI&logo=githubactions&logoColor=white)](https://github.com/lenny-ts/league_profile_tool/actions/workflows/ci.yml)
[![VirusTotal workflow status](https://img.shields.io/github/actions/workflow/status/lenny-ts/league_profile_tool/virustotal-report.yml?style=flat-square&label=VirusTotal&logo=virustotal&logoColor=white)](res/docs/SECURITY_REPORT.md)
[![MIT license](https://img.shields.io/github/license/lenny-ts/league_profile_tool?style=flat-square&color=9E6A03)](LICENSE)

![League Profile Tool screenshot](res/img/demo.png)

## Install

1. Download the installer from the [latest release](https://github.com/lenny-ts/league_profile_tool/releases/latest): use `.exe` or `.msi` on **Windows x64**, or `.dmg` on **Apple silicon Macs**.
2. Open the League client, sign in, then open League Profile Tool. Your Riot ID should appear on the home screen.
3. Open **Icons** in the sidebar, find an icon by name or ID, and click **Apply Icon**. Icons you don't own can appear in chat and above the friends list; the official profile still shows an icon you own.

> [!TIP]
> If your Riot ID doesn't appear, check that you're signed into League and reopen the tool. **System Logs** shows connection errors if it still can't connect.

## Using the app

- Use **Background** to pick a champion skin, **Tokens** to set your challenge medals and title, and **Profile Bio** to edit your chat message and presence.
- To reuse a setup, apply your changes, open **Presets**, give it a name, and click **Save Preset**. To restore your last applied settings when League reconnects, turn on **Auto-Restore Profile** in **Settings**.
- To show the track you're listening to, open **Music Sync**, enter your Last.fm username and API key, and enable sync. You can set a separate bio for when nothing is playing.
- In **Friends**, select the accounts you want to remove. In **Lobby Manager**, select friends to invite to your lobby.

For a longer demo, see the [full walkthrough on YouTube](https://www.youtube.com/watch?v=zd6FKj8uvA4).

### Client themes and rank overrides

**Rank Overrides** changes the rank shown in chat and social cards. It doesn't change your actual rank. To show the override in the League profile card too, turn on **Profile Overview** in **Rank Overrides**, apply your changes, and restart the League client.

The Profile Overview override, **Overview Cards**, and **Client Themes** use [Pengu Loader](https://github.com/PenguLoader/PenguLoader). On Windows, League Profile Tool sets up the official runtime and its plugins automatically. Windows may ask for administrator approval when Pengu starts. If setup fails, open **Settings → Pengu Loader Integration** and choose **Install Pengu & Plugins**.

The managed copy lives under `%LOCALAPPDATA%\League Profile Tool\Pengu Loader`. Pengu Loader is distributed under its own MIT license.

![A custom League client theme](res/img/demo-theme.png)

## Develop

You'll need a supported Node.js LTS release (at least 22.22.2), stable Rust, and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS. Keep the League client open to test profile changes.

```sh
git clone https://github.com/lenny-ts/league_profile_tool.git
cd league_profile_tool
npm ci
npm run tauri dev
```

```sh
npm test             # Frontend and plugin tests
npm run build        # Type-check and build the frontend
npm run tauri build  # Build the desktop app and installer
```

## Project links

- [Changelog](res/docs/CHANGELOG.md) · [Release scan reports](res/docs/SECURITY_REPORT.md) · [Security policy](res/docs/SECURITY.md)
- [Contributing](res/docs/CONTRIBUTING.md) · [Code of conduct](res/docs/CODE_OF_CONDUCT.md) · [Ko-fi](https://ko-fi.com/profumato)

[![Project contributors](https://contrib.rocks/image?repo=lenny-ts/league_profile_tool)](https://github.com/lenny-ts/league_profile_tool/graphs/contributors)

[MIT license](LICENSE). League Profile Tool is an independent project and is not affiliated with Riot Games.
