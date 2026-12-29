# Relay

Use your phone as a remote for a Windows laptop on the same Wi-Fi. Open apps, adjust the volume, control media or move through slides from your phone browser.

**[Try the interactive demo](https://relay-remote.pages.dev/)** · **[Download Relay for Windows](https://relay-remote.pages.dev/Relay.zip)** · [Setup and troubleshooting](Relay/README.md)

[![Relay phone interface showing a volume command](website/share.png)](https://relay-remote.pages.dev/)

## Get started

You need Windows 10 or 11, [Node.js 22 or newer](https://nodejs.org/en/download), Windows PowerShell 5.1 and a phone with a modern browser.

1. Download the ZIP and extract it. If you cloned this repository, open the [Relay](Relay/) folder.
2. Double-click **Start Relay.cmd** on the laptop. Leave its terminal open.
3. Connect your phone to the same trusted private Wi-Fi and scan the QR code on the laptop.
4. Tap **Get pairing code** on the phone. Enter the six digits on the laptop and click **Connect phone**.
5. Send **Check battery** from the phone. You can also use your keyboard’s dictation or the quick controls.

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

Use a trusted private network. The phone interface loads over local HTTP. Phone commands and replies use TweetNaCl with temporary session keys, but the page itself is served without HTTPS. Do not forward the port or expose the server to the internet.

Only approve your own phone. Pairing codes expire after 90 seconds. The session expires after 30 minutes without a successful phone command. Click **Stop Relay** on the laptop to shut down the server. Closing the dashboard tab alone leaves it running.

## Development

- [Relay/](Relay/) contains the Windows launcher, Node.js server, phone and laptop interfaces, Windows helper, tests and bundled dependencies.
- [website/](website/) contains the static public site, demo and downloadable ZIP. The live site is hosted separately on Cloudflare Pages.

To run the tests on Windows, open a terminal at the repository root and run

```powershell
node --test Relay/relay.test.js
```

The tests cover English and Hinglish parsing, pairing, rejected commands, replay protection, expiry, and a read-only Windows status check. No npm install is required.

See the [bundled dependency notices](Relay/vendor/) for QRCode and TweetNaCl.
