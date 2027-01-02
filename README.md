# Relay

Say **“Play a sunrise timelapse on YouTube”** on your phone. Relay finds the first video and opens it on your Windows laptop. Use mobile data, another Wi-Fi network, or a direct connection on trusted local Wi-Fi.

**[Try the interactive demo](https://relay-remote.pages.dev/)** · **[Download Relay for Windows](https://relay-remote.pages.dev/Relay.zip)** · [Setup and troubleshooting](Relay/README.md)

[![Relay phone demo playing a sunrise timelapse](website/share.png)](https://relay-remote.pages.dev/)

## Get started

You need Windows 10 or 11, [Node.js 22 or newer](https://nodejs.org/en/download), Windows PowerShell 5.1 and a phone with a modern browser.

1. Download the ZIP and extract it. If you cloned this repository, open the [Relay](Relay/) folder.
2. Double-click **Start Relay.cmd** on the laptop. Leave its terminal open.
3. Choose **Internet** for separate networks or **Local Wi-Fi** for the same private network. Scan the laptop QR code with your phone.
4. Tap **Get pairing code** on the phone. Enter the six digits on the laptop and click **Connect phone**.
5. Try **Play**, tap **Speak**, and say a title. Review it and tap **Play**, or enable **Auto-send** first. If speech recognition is unavailable, type or use keyboard dictation.

## Find something to watch

- **Play** opens a YouTube video by title or link. Relay requests autoplay. Browser settings, consent or sign-in prompts can require a click. If Relay cannot resolve a title, it opens search results.
- **YouTube** and **Google** open results on the laptop. Enter just the topic, including in your preferred dictation language.
- **Command** understands complete phrases like “Search Google for sunset in Mangalore”, “Play NASA Webb on YouTube” or “Set volume to 25 and play ocean waves”. Put the search or video last. Everything after the search prefix becomes part of the query.

## Saved shortcuts

Choose **New shortcut** in the phone or laptop interface. Start from **Study mode**, **Quiet time** or **Morning**, or write your own sequence. Preview up to five actions, save, then tap the name or send **Run Study mode**. Edit and delete shortcuts from the same panel.

Each browser can store up to 20 shortcuts per site address. The [public shortcut demo](https://relay-remote.pages.dev/#shortcuts) saves a separate practice list and never sends commands to your laptop.

## Commands to try

| Type or dictate | What happens |
| --- | --- |
| Open Chrome and set volume to 10 | Opens Chrome and sets Windows volume to 10% |
| Chrome kholo aur volume 10 karo | Performs the same actions in Hinglish |
| Open Downloads | Opens the Downloads folder |
| Pause | Pauses a compatible active media session |
| Next slide | Sends Page Down to a supported foreground presentation or PDF viewer |

Relay recognizes a [defined set of phrases](Relay/commands.js) and checks the entire message before running up to five actions. It cannot run arbitrary shell commands. The website demo simulates these actions in your browser without connecting to your laptop.

## Network and privacy

**Internet** is optional. Both devices need internet access. The laptop makes an outbound WebSocket connection to a Cloudflare Worker. The QR link pins the laptop’s temporary public key in its URL fragment. A Durable Object forwards messages without storing a command history. Keep the QR link private. Disconnecting closes the channel.

**Local Wi-Fi** works without Cloudflare. Use a trusted private network. The phone interface loads over local HTTP. Phone commands and replies use TweetNaCl with temporary session keys, but the page itself is served without HTTPS. Do not forward the port or expose the server to the internet.

Speech recognition may send audio to your browser’s speech provider. Relay receives text. Search terms go to the selected service. Only approve your own phone. Pairing codes expire after 90 seconds. The session expires after 30 minutes without a successful phone command. Click **Stop Relay** on the laptop to shut down the server. Closing the dashboard tab alone leaves it running.

## Development

- [Relay/](Relay/) contains the Windows launcher, Node.js server, phone and laptop interfaces, Windows helper, tests and bundled dependencies.
- [website/](website/) contains the static public site, demo and downloadable ZIP. Run `./build.ps1` in PowerShell 7 to rebuild the Windows ZIP and generate the HTTPS phone app in `website/remote/` before uploading the website directory to Cloudflare Pages.
- [cloud/worker.mjs](cloud/worker.mjs) implements the Internet transport. The Worker uses an ES module entry point, a SQLite-backed Durable Object class named `Room`, and a `ROOMS` binding. The host and phone use protocol v1. See [deployment notes](cloud/README.md).

To run the tests on Windows, open a terminal at the repository root and run

```powershell
node --test Relay/*.test.js
```

The tests cover English and Hinglish parsing, both connection modes, YouTube result selection, rejected commands, replay protection, expiry, and a read-only Windows status check. No npm install is required.

See the [bundled dependency notices](Relay/vendor/) for QRCode and TweetNaCl.
