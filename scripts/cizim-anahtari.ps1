# Canlı sunucuya çizim motorunun Cloudflare anahtarını yazar (yeni resmi haberlerin resmi için) ve API'yi yeniden kurar.
# Cloudflare değerleri D:\jarvis\.env, Render anahtarı bu deponun .env dosyasından okunur; ekrana yazılmaz.
# Kullanım: powershell -ExecutionPolicy Bypass -File scripts\cizim-anahtari.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
function Deger($dosya, $ad) {
  $s = Get-Content $dosya | Where-Object { $_ -match "^$ad=" } | Select-Object -First 1
  if (-not $s) { throw "$ad bulunamadi: $dosya" }
  $s.Substring($ad.Length + 1).Trim()
}
$headers = @{ Authorization = "Bearer $(Deger (Join-Path $root '.env') 'RENDER_API_KEY')"; "Content-Type" = "application/json" }
$api = "https://api.render.com/v1/services/srv-dbfib88473hc73daa610"
foreach ($ad in "CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN") {
  $govde = @{ value = (Deger "D:\jarvis\.env" $ad) } | ConvertTo-Json
  Invoke-RestMethod -Method Put -Uri "$api/env-vars/$ad" -Headers $headers -Body $govde | Out-Null
  Write-Output "$ad yazildi"
}
Invoke-RestMethod -Method Post -Uri "$api/deploys" -Headers $headers -Body '{}' | Out-Null
Write-Output "API yeniden kuruluyor."
