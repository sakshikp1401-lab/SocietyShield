param([switch]$CreateSigningKey)
$ErrorActionPreference = 'Stop'
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$bin = "$env:JAVA_HOME\bin"
$sdk = "$env:LOCALAPPDATA\Android\Sdk"
$tools = "$sdk\build-tools\36.0.0"
$platform = "$sdk\platforms\android-36\android.jar"
$vault = "$env:LOCALAPPDATA\SocietyShieldSigning"
$store = "$vault\release.p12"
$credential = "$vault\release.dpapi"
function Invoke-AndroidTool($binary, [string[]]$arguments) {
  & $binary @arguments
  if ($LASTEXITCODE -ne 0) { throw "Build failed at $binary" }
}
Push-Location $PSScriptRoot
try {
  New-Item -ItemType Directory -Force out | Out-Null
  Copy-Item ../public/icon-192.png res/drawable-nodpi/shield.png -Force
  Invoke-AndroidTool "$tools\aapt2.exe" @('compile','--dir','res','-o','out/res.zip')
  Invoke-AndroidTool "$tools\aapt2.exe" @('link','-I',$platform,'--manifest','AndroidManifest.xml','-o','out/unsigned.apk','out/res.zip')
  $key = ((Get-Content ../.env.local | Where-Object { $_ -match '^VITE_SUPABASE_PUBLISHABLE_KEY=' }) -split '=',2)[1].Trim().Trim('"')
  if ($key -notmatch '^sb_publishable_[a-zA-Z0-9_-]+$') { throw 'Expected Supabase publishable key' }
  ('package in.societyshield.resident; final class ClientConfig { static final String KEY="'+$key+'"; }') | Set-Content -Encoding ascii out/ClientConfig.java
  Invoke-AndroidTool "$bin\javac.exe" @('--release','11','-classpath',$platform,'-d','out','MainActivity.java','out/ClientConfig.java')
  $classes = @(Get-ChildItem 'out/in/societyshield/resident/MainActivity*.class' | Select-Object -ExpandProperty FullName)
  Invoke-AndroidTool "$bin\java.exe" (@('-cp',"$tools\lib\d8.jar",'com.android.tools.r8.D8','--release','--min-api','26','--lib',$platform,'--output','out') + $classes)
  Invoke-AndroidTool "$bin\jar.exe" @('uf','out/unsigned.apk','-C','out','classes.dex')
  Invoke-AndroidTool "$tools\zipalign.exe" @('-f','4','out/unsigned.apk','out/aligned.apk')
  if ($CreateSigningKey -and !(Test-Path $store) -and !(Test-Path $credential)) {
    New-Item -ItemType Directory -Force $vault | Out-Null
    $env:SS_SIGNING_PASSWORD = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(36))
    ConvertTo-SecureString $env:SS_SIGNING_PASSWORD -AsPlainText -Force | ConvertFrom-SecureString | Set-Content $credential
    Invoke-AndroidTool "$bin\keytool.exe" @('-genkeypair','-alias','societyshield','-keystore',$store,'-storetype','PKCS12','-storepass:env','SS_SIGNING_PASSWORD','-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=SocietyShield')
  }
  if (!(Test-Path $store)) {throw 'Original signing key required.'}
  $secret = Get-Content $credential | ConvertTo-SecureString
  $env:SS_SIGNING_PASSWORD = [Net.NetworkCredential]::new('',$secret).Password
  Invoke-AndroidTool "$bin\java.exe" @('-jar',"$tools\lib\apksigner.jar",'sign','--ks',$store,'--ks-pass','env:SS_SIGNING_PASSWORD','--out','out/SocietyShield.apk','out/aligned.apk')
  Invoke-AndroidTool "$bin\java.exe" @('-jar',"$tools\lib\apksigner.jar",'verify','--verbose','out/SocietyShield.apk')
  & "$tools\aapt2.exe" dump badging out/SocietyShield.apk | Select-String "package:|sdkVersion|launchable|targetSdk"
  Get-FileHash out/SocietyShield.apk | Select-Object -ExpandProperty Hash
} finally {
  Remove-Item Env:SS_SIGNING_PASSWORD -ErrorAction SilentlyContinue
  Pop-Location
}
