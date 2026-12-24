# Google Play inceleme hesabının değerlerini .env'den canlı API'ye yazar ya da siler; değerler ekrana yazılmaz.
# Sonra API yeniden kurulmalı: powershell -ExecutionPolicy Bypass -File scripts\canli-guncelle.ps1 -Servis API
# Kullanım: powershell -ExecutionPolicy Bypass -File scripts\inceleme-hesabi.ps1 [-Kapat]
param([switch]$Kapat)
$ErrorActionPreference = "Stop"
$env_ = Get-Content (Join-Path (Split-Path -Parent $PSScriptRoot) ".env")
function Deger($ad) {
  $s = $env_ | Where-Object { $_ -match "^$ad=" } | Select-Object -First 1
  if (-not $s) { throw "$ad .env dosyasinda yok" }
  $s.Substring($ad.Length + 1).Trim()
}
$headers = @{ Authorization = "Bearer $(Deger 'RENDER_API_KEY')"; "Content-Type" = "application/json" }
$api = "https://api.render.com/v1/services/srv-dbfib88473hc73daa610/env-vars"
foreach ($ad in "PLAY_INCELEME_TELEFON", "PLAY_INCELEME_SIFRE", "PLAY_INCELEME_KOD") {
  if ($Kapat) { Invoke-RestMethod -Method Delete -Uri "$api/$ad" -Headers $headers | Out-Null; Write-Output "$ad silindi" }
  else {
    $govde = @{ value = (Deger $ad) } | ConvertTo-Json
    Invoke-RestMethod -Method Put -Uri "$api/$ad" -Headers $headers -Body $govde | Out-Null
    Write-Output "$ad yazildi"
  }
}
