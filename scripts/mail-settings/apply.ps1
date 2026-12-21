param([switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
$ref = 'ktsquzhndcchdbomywwx'
if ((Get-Content -Raw "$PSScriptRoot/../../supabase/.temp/project-ref").Trim() -ne $ref) { throw 'Unexpected project' }
$subjects = Select-String -Path "$PSScriptRoot/supabase/config.toml" -Pattern '^subject = "(.+)"'
$body = @{}
$i = 0
foreach ($kind in 'confirmation','invite','magic_link') {
  $html = Get-Content -Raw -Encoding utf8 "$PSScriptRoot/supabase/templates/$kind.html"
  if (!$html.Contains('{{ .ConfirmationURL }}') -or !$html.Contains('download=1')) { throw "Check $kind links" }
  $body["mailer_subjects_$kind"] = $subjects[$i++].Matches[0].Groups[1].Value
  $body["mailer_templates_${kind}_content"] = $html
}
if ($CheckOnly) { Write-Output 'Templates validated'; return }
$token = Read-Host 'Paste token privately and press Enter' -AsSecureString
try {
  $result = Invoke-RestMethod -Method Patch -Uri "https://api.supabase.com/v1/projects/$ref/config/auth" -Authentication Bearer -Token $token -ContentType 'application/json; charset=utf-8' -Body ($body | ConvertTo-Json -Compress)
  foreach ($key in $body.Keys) { if ($result.$key -cne $body[$key]) { throw 'Verification incomplete' } }
  Write-Output 'Three templates verified. Revoke the token now.'
} catch { Write-Warning 'Could not verify all three templates. Check the Supabase email dashboard.' }
finally { $token.Dispose(); $result = $null }
