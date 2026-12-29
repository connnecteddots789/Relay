# Relay for Windows

Control your laptop from a phone browser on the same trusted Wi-Fi. You can type or dictate with your phone keyboard. No phone app, account, subscription or API key is required.

## First connection

1. Keep the files together. If you received Relay.zip, extract it first.
2. On the laptop, double-click **Start Relay.cmd**. Leave the terminal open. If your default browser does not open, visit http://127.0.0.1:47820 on this laptop.
3. Connect the phone to the same trusted Wi-Fi. Scan the QR code on the laptop or type the full address printed under it, including http:// and the port. Use a regular phone browser tab.
4. Tap **Get pairing code** on the phone. Within 90 seconds enter those six digits on your laptop and click **Connect phone**. Approve only your own request.
5. On the phone, tap the command box. Type or tap the microphone on your keyboard, dictate, review the words, then press **Send**. Try **Check battery** first. For buttons and a volume slider, scroll to Quick controls.

Keep the laptop awake and unlocked. One phone tab can connect at a time. A refresh usually keeps the session. If you lose the phone tab, click Disconnect phone on the laptop and pair again. The session ends after 30 minutes without a successful phone command. Closing just the browser leaves the server running. Use **Stop Relay** or close the Relay terminal to end it.

## Saved shortcuts

Tap **New shortcut** under the command box. Choose **Study mode**, **Quiet time** or **Morning** as a starting point, or enter your own name and up to five supported actions. The preview shows the actions in order. Saving a shortcut does not run it.

Tap its name to run it, or type or dictate **Run Study mode** and send. **Edit** lets you change or delete it. You can keep up to 20 shortcuts per browser and site address. They use local browser storage and do not sync between devices. A new laptop IP will have a separate list on the phone. Clearing site data removes the saved shortcuts for that address.

## Examples

- Open Chrome and set volume to 10
- Chrome kholo aur volume 10 karo
- Open YouTube
- Open Downloads, then open Notepad
- Volume up / volume down / mute / unmute
- Check battery / status
- Play / pause / next track / previous track
- Show desktop
- Next slide / previous slide

Each slash separates alternatives. Tap **Commands** for more examples. Relay recognizes predefined phrases and up to five actions per message. It checks the entire message before executing actions in order. If Windows cannot complete a later action, earlier ones may already have run. It cannot execute arbitrary shell commands, click through apps, choose songs by name or complete open-ended tasks.

A positive volume setting unmutes the active audio output. Volume up and down change it by five points. Play and pause need a compatible active Windows media session. Quick controls also include a standard Play / pause media key. Next and previous send media keys and depend on your player. Slide keys send Page Up or Page Down to a foreground PowerPoint, LibreOffice, supported browser or PDF viewer. These key commands confirm dispatch only.

## Connectivity and privacy

- Use only a trusted private network. Relay serves the phone interface over HTTP. Phone commands and replies use TweetNaCl boxes with temporary keys, but the page itself is not authenticated by HTTPS. Someone actively interfering with the network could change the page. Do not expose Relay to the internet or forward its port.
- The laptop dashboard uses the loopback address. The phone page binds to one private IPv4 interface, preferring Wi-Fi. If the laptop changes networks, stop and restart Relay. Both devices must be allowed to communicate directly. Guest, hotel and campus Wi-Fi may isolate devices.
- If Windows prompts about Node.js, only allow it on trusted private networks. No firewall settings are changed by Relay. Leave the firewall on. See [Microsoft's firewall guidance](https://support.microsoft.com/en-us/windows/security/firewall/risks-of-allowing-apps-through-windows-firewall).
- Relay keeps the last eight completed actions in memory. The phone browser stores its temporary session in tab storage. Your keyboard provider may process dictation. Website commands open those services in your usual browser.
- No background installation, automatic startup or cloud relay. Stop Relay when finished.

## Requirements and testing

Windows 10/11, Node.js 22 or newer on PATH, Windows PowerShell 5.1 with Add-Type available, and a modern mobile browser. Commands are parsed in commands.js. Windows.cs and windows.js contain the approved actions. Run node --test relay.test.js from this folder to test local pairing, parsing, replay rejection, session expiry and Windows status. The tests use loopback and do not launch apps or change volume.

Bundled components include TweetNaCl.js 1.0.3 and the QRCode generator from qrcode-terminal. See vendor for license notices.
