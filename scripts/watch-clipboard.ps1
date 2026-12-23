Add-Type -AssemblyName System.Windows.Forms
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Process-Clip([string]$raw) {
  $clean = $raw.Replace([char]0x00A0, ' ').Trim()
  if (($clean.StartsWith("[") -or $clean.StartsWith("{")) -and $clean.Contains('"topicCode"')) {
    $tmp = Join-Path (Get-Location) "audit_reads\auto_clip_batch.json"
    [System.IO.File]::WriteAllText($tmp, $clean, $utf8NoBom)
    Write-Host "`n⚡ Detected question batch -> running SSOT validator & importer..." -ForegroundColor Yellow
    npx --yes tsx scripts\import-questions.ts audit_reads\auto_clip_batch.json
    [console]::beep(900, 180)
  }
}

# Immediately process Batch 2 already sitting in your clipboard
$last = [System.Windows.Forms.Clipboard]::GetText()
if ($last) { Process-Clip $last }

Write-Host "`n🎧 Clipboard Auto-Importer active (BOM-free)! Click 'Copy' on any JSON batch (Ctrl+C to stop).`n" -ForegroundColor Cyan
while ($true) {
  Start-Sleep -Milliseconds 700
  try {
    $clip = [System.Windows.Forms.Clipboard]::GetText()
    if ($clip -and $clip -ne $last) {
      $last = $clip
      Process-Clip $clip
    }
  } catch {}
}
