# Installs the latest fleam release for the current user. No administrator rights needed.
#   irm https://raw.githubusercontent.com/regueiroangel/fleam/main/install.ps1 | iex
& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $base = 'https://github.com/regueiroangel/fleam/releases/latest/download'
    $name = 'fleam-windows-x86_64-setup.exe'
    $tmp = Join-Path $env:TEMP ([guid]::NewGuid())
    New-Item -ItemType Directory $tmp | Out-Null
    try {
        Write-Host "Downloading $name..."
        Invoke-WebRequest -UseBasicParsing "$base/$name" -OutFile "$tmp\$name"
        Invoke-WebRequest -UseBasicParsing "$base/SHA256SUMS.txt" -OutFile "$tmp\SHA256SUMS.txt"
        $line = Get-Content "$tmp\SHA256SUMS.txt" | Where-Object { $_.EndsWith("  $name") }
        if (-not $line -or (Get-FileHash "$tmp\$name" -Algorithm SHA256).Hash -ne $line.Split(' ')[0]) { throw "The checksum of $name does not match" }
        $setup = Start-Process "$tmp\$name" -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART' -Wait -PassThru
        if ($setup.ExitCode -ne 0) { throw "The installer failed with code $($setup.ExitCode)" }
        Write-Host 'fleam is installed. Open a new terminal and run: fleam --help'
    } finally {
        Remove-Item -Recurse -Force $tmp
    }
}
