$ErrorActionPreference = 'Stop'
$lock = [Threading.Mutex]::new($false, 'Local\YMusicCustomizerSetup')
$acquired = $false
$pending = $null
$generated = $null

try {
    $windows = Join-Path (Split-Path -Parent $PSScriptRoot) 'windows'
    . (Join-Path $windows 'scripts\host-paths.ps1')
    $source = Join-Path $windows 'mod\ymusic-customizer.js'
    $mods = Join-Path $env:APPDATA 'YandexMusic\mods'
    $target = Join-Path $mods 'ymusic-customizer.js'
    if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
        throw 'В Яндекс Музыке не найден активный Customizer. Сначала установи или включи мод.'
    }

    $names = @('Яндекс Музыка', 'Yandex Music', 'Yandex_Music', 'YandexMusic')
    $running = @(Get-Process -Name $names -ErrorAction SilentlyContinue)
    $exe = $running | ForEach-Object { $_.Path } | Where-Object {
        $_ -and (Test-Path -LiteralPath (Join-Path (Split-Path -Parent $_) 'resources\app.asar') -PathType Leaf)
    } | Select-Object -First 1
    if (-not $exe) {
        $directory = Find-YMusicApp
        if ($directory) {
            $exe = $names | ForEach-Object { Join-Path $directory "$_.exe" } |
                Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
        }
    }
    if (-not $exe) {
        throw 'Не удалось найти Яндекс Музыку. Открой её из меню «Пуск» и снова запусти этот файл.'
    }

    try { $acquired = $lock.WaitOne(0) } catch [Threading.AbandonedMutexException] { $acquired = $true }
    if (-not $acquired) {
        throw 'Уже идёт установка или обновление Customizer. Дождись окончания и повтори запуск.'
    }

    $id = [Guid]::NewGuid().ToString('N')
    $pending = Join-Path $mods ('.ymc-' + $id + '.tmp')
    $backup = $target + '.backup.local.' + $id
    Copy-Item -LiteralPath $source -Destination $pending
    $musicHome = Split-Path -Parent $mods
    $loaderMain = Join-Path $musicHome 'modloader\main.js'
    $loaderPreload = Join-Path $musicHome 'modloader\preload.js'
    $loaderPatch = Join-Path $windows 'scripts\discord-loader.ps1'
    if ((Test-Path -LiteralPath $loaderMain) -and (Test-Path -LiteralPath $loaderPreload)) {
        $generated = Join-Path ([IO.Path]::GetTempPath()) ('ymc-native-' + $id + '.cjs')
        & python (Join-Path $PSScriptRoot 'embed-update-key.py') $generated
        if ($LASTEXITCODE) { throw 'Не удалось подготовить локальный модуль Customizer.' }
        . $loaderPatch
        $updater = [IO.File]::ReadAllText($generated)
        $oldMain = [IO.File]::ReadAllText($loaderMain)
        $oldPreload = [IO.File]::ReadAllText($loaderPreload)
        $newMain = Edit-UpdateLoader $oldMain $updater
        $newPreload = Edit-UpdateLoader $oldPreload $updater -Preload
    }

    foreach ($process in $running | Where-Object { $_.Path -eq $exe -and $_.MainWindowHandle }) {
        if ($process.CloseMainWindow()) { [void]$process.WaitForExit(2000) }
    }
    foreach ($process in Get-Process -Name $names -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }) {
        Stop-Process -InputObject $process -Force
        if (-not $process.WaitForExit(5000)) { throw 'Яндекс Музыка не успела завершить работу.' }
    }

    if ($generated) {
        $mainBackup = $loaderMain + '.ymc-backup.' + $id
        $preloadBackup = $loaderPreload + '.ymc-backup.' + $id
        try {
            if ($oldMain -cne $newMain) { Set-DiscordLoader $loaderMain $oldMain $newMain $mainBackup }
            if ($oldPreload -cne $newPreload) { Set-DiscordLoader $loaderPreload $oldPreload $newPreload $preloadBackup }
            $repairHome = Join-Path $musicHome 'customizer-repair'
            if (Test-Path -LiteralPath $repairHome -PathType Container) {
                Copy-Item -LiteralPath $generated -Destination (Join-Path $repairHome 'update.cjs') -Force
                Copy-Item -LiteralPath $loaderPatch -Destination (Join-Path $repairHome 'discord-loader.ps1') -Force
            }
        } catch {
            if (Test-Path -LiteralPath $preloadBackup) { [IO.File]::Replace($preloadBackup, $loaderPreload, $null) }
            if (Test-Path -LiteralPath $mainBackup) { [IO.File]::Replace($mainBackup, $loaderMain, $null) }
            throw
        }
    }
    [IO.File]::Replace($pending, $target, $backup)
    Start-Process -FilePath $exe -WorkingDirectory (Split-Path -Parent $exe) -WindowStyle Normal
    Write-Host "Локальный Customizer применён. Резервная копия: $backup"
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally {
    if ($pending -and (Test-Path -LiteralPath $pending)) { Remove-Item -LiteralPath $pending -Force }
    if ($generated -and (Test-Path -LiteralPath $generated)) { Remove-Item -LiteralPath $generated -Force }
    if ($acquired) { $lock.ReleaseMutex() }
    $lock.Dispose()
}
