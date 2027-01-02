$ErrorActionPreference='Stop'
$root=$PSScriptRoot
$source=Join-Path $root 'Relay'
$site=Join-Path $root 'website'
$remote=Join-Path $site 'remote'
New-Item -ItemType Directory -Force -Path $remote | Out-Null
Copy-Item -LiteralPath "$source/commands.js","$source/public/shortcuts.js" -Destination $site
Copy-Item -LiteralPath "$source/commands.js" -Destination $remote
foreach ($asset in 'style.css','art.svg','app.js','nacl.js','box.js','net.js','shortcuts.js') {
    Copy-Item -LiteralPath "$source/public/$asset" -Destination $remote
}
$html=Get-Content -LiteralPath "$source/public/index.html" -Raw -Encoding utf8
$html=$html.Replace('src="/','src="/remote/').Replace('href="/','href="/remote/')
[IO.File]::WriteAllText("$remote/index.html",$html,[Text.UTF8Encoding]::new($false))

# Only ship the runtime folder. The public demo and infrastructure stay out of the ZIP.
$files=Get-ChildItem -LiteralPath $source -Recurse -Force -File
if($files | Where-Object {$_.Name.StartsWith('.') -or $_.Extension -in '.log','.tmp','.env' -or $_.FullName -match '[\\/]node_modules[\\/]'}){throw 'Unexpected files in Relay directory.'}
Compress-Archive -LiteralPath $source -DestinationPath "$site/Relay.zip" -Force
$zip=[IO.Compression.ZipFile]::OpenRead("$site/Relay.zip")
try {
  if($zip.Entries.Count -ne $files.Count -or !$zip.GetEntry('Relay/Start Relay.cmd')){throw 'Incomplete ZIP'}
  Write-Output "Verified $($files.Count) packaged files"
} finally { $zip.Dispose() }
