$ErrorActionPreference = 'Stop'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Установите Node.js 18 или новее.' }
$secret = Read-Host 'Введите API-токен школы XL (ввод скрыт)' -AsSecureString
$ptr = [IntPtr]::Zero
$previous = $env:API_TOKEN
try {
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    $env:API_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    if (-not $env:API_TOKEN) { throw 'Токен не указан.' }
    Write-Host 'Откройте http://127.0.0.1:4281 . Для остановки нажмите Ctrl+C.'
    & node (Join-Path $PSScriptRoot 'admin-local.mjs')
} finally {
    $env:API_TOKEN = $previous
    if ($ptr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
    $secret.Dispose()
}
