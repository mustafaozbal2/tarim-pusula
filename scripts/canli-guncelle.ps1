# Canlı sunucuyu (Render: API + web sitesi) dev dalının son commit'iyle yeniden kurar.
# Render GitHub'dan kendiliğinden kurmadığı için gerekir. Anahtar .env'deki RENDER_API_KEY'den okunur.
# Kullanım: önce `git push origin dev`, sonra: powershell -ExecutionPolicy Bypass -File scripts\canli-guncelle.ps1
# Seçenekler: -Servis API,Site (yalnız bunlar) · -Commit <tam sha> (geri dönüş: eski commit'i kurar)
#             -Durum (kurmaz; canlıdaki son kurulumları yazar) · -Env <yol> (.env başka klasördeyse)
param([string]$Servis = "API,Web,Site", [string]$Commit = "", [switch]$Durum, [string]$Env = "")
$root = Split-Path -Parent $PSScriptRoot
if (-not $Env) { $Env = Join-Path $root ".env" }
$line = Get-Content $Env | Where-Object { $_ -match '^RENDER_API_KEY=' } | Select-Object -First 1
if (-not $line) { Write-Error "RENDER_API_KEY .env dosyasinda yok"; exit 1 }
$key = $line.Substring("RENDER_API_KEY=".Length).Trim()
$headers = @{ Authorization = "Bearer $key"; "Content-Type" = "application/json" }
$services = @{ "API" = "srv-dbfib88473hc73daa610"; "Web" = "srv-dbfig7avcj2c7389lasg"; "Site" = "srv-dbkbe20473hc7386ll20" }
foreach ($name in $Servis.Split(",")) {
  $adres = "https://api.render.com/v1/services/$($services[$name])/deploys"
  if ($Durum) {
    foreach ($d in (Invoke-RestMethod -Uri "${adres}?limit=3" -Headers $headers)) {
      Write-Output "$name $($d.deploy.status) $($d.deploy.commit.id.Substring(0,7)) $($d.deploy.finishedAt)"
    }
    continue
  }
  $govde = @{ clearCache = "do_not_clear" }
  if ($Commit) { $govde.commitId = $Commit }
  $r = Invoke-RestMethod -Method Post -Uri $adres -Headers $headers -Body ($govde | ConvertTo-Json)
  Write-Output "$name kurulumu basladi: $($r.id) ($($r.status))"
}
if (-not $Durum) { Write-Output "Birkac dakika sonra: https://tarim-pusula.onrender.com" }
