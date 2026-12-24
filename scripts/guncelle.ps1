# Telefondaki uygulamaya yeni sürüm gönderir (APK'yı yeniden kurmadan). Kullanım: powershell -ExecutionPolicy Bypass -File scripts\guncelle.ps1 "ne degisti"
# Not: mesajda noktalı virgül/tırnak kullanma; npx + cmd üzerinden takılıyordu, bu yüzden eas doğrudan ve CI=1 ile çalışır.
param([string]$Mesaj = "guncelleme")
Set-Location (Join-Path (Split-Path -Parent $PSScriptRoot) "apps\mobile")
$env:EXPO_PUBLIC_API_URL = "https://tarim-pusula-api.onrender.com"
$env:EXPO_PUBLIC_GOOGLE_CLIENT_ID = "460656952633-ssf6v84cptjpt20brhjmv4fu7dfnnjbb.apps.googleusercontent.com"
$env:CI = "1"
$Mesaj = $Mesaj -replace '[;"]', ' '
eas update --channel preview --environment preview --message $Mesaj
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
# Play'den kuranlar ayrı kanaldadır. EXPO_PUBLIC_PLAY=1 şart: yoksa uygulama Play dışından APK kurmaya çalışır (Play kuralına aykırı).
$env:EXPO_PUBLIC_PLAY = "1"
eas update --channel production --environment production --clear-cache --message $Mesaj
exit $LASTEXITCODE
