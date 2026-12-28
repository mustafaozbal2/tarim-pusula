# Canlı API'nin SMS yolunu Verimor'a çevirir; -Geri ile telefondaki SmsGate'e döner. Değerler .env'den okunur, ekrana yazılmaz.
# Sonra: powershell -ExecutionPolicy Bypass -File scripts\canli-guncelle.ps1 -Servis API
# Önce Verimor'da: harfli başlık onayı (0850 numarası API'de gönderici olamaz), API şifresi (OİM giriş şifresi değil) ve Render çıkış IP'lerinin izni.
param([switch]$Geri)
$ErrorActionPreference = "Stop"
$env_ = Get-Content (Join-Path (Split-Path -Parent $PSScriptRoot) ".env")
function Deger($ad) {
  $s = $env_ | Where-Object { $_ -match "^$ad=." } | Select-Object -First 1
  if (-not $s) { throw "$ad .env dosyasinda yok ya da bos" }
  $s.Substring($ad.Length + 1).Trim()
}
$headers = @{ Authorization = "Bearer $(Deger 'RENDER_API_KEY')"; "Content-Type" = "application/json" }
$api = "https://api.render.com/v1/services/srv-dbfib88473hc73daa610/env-vars"
$yaz = [ordered]@{}
if (-not $Geri) { foreach ($ad in "VERIMOR_USER", "VERIMOR_PASSWORD", "VERIMOR_HEADER") { $yaz[$ad] = Deger $ad } }
# Sağlayıcı en son yazılır: ayar eksikken geçilirse API sahte SMS'e düşer.
$yaz["SMS_PROVIDER"] = if ($Geri) { "smsgate" } else { "verimor" }
foreach ($ad in $yaz.Keys) {
  Invoke-RestMethod -Method Put -Uri "$api/$ad" -Headers $headers -Body (@{ value = $yaz[$ad] } | ConvertTo-Json) | Out-Null
  Write-Output "$ad yazildi"
}
