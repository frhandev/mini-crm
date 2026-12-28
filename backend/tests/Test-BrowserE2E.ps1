
#Requires -Version 5.1

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [switch]$ConfirmIsolatedDatabase,

    [string]$TestFilter = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not $ConfirmIsolatedDatabase) {
    throw "Isolated database confirmation is required."
}

$root = (Resolve-Path (
    Join-Path $PSScriptRoot "..\.."
)).Path

$frontend = Join-Path $root "frontend"
$backend = Join-Path $root "backend"
$apiDirectory = Join-Path $backend "MiniCrm.Api"
$infrastructure = Join-Path $backend "MiniCrm.Infrastructure"
$solution = Join-Path $backend "MiniCrm.slnx"

$runId = [Guid]::NewGuid().ToString("N")
$containerName = "mini-crm-e2e-$runId"

$dbName = "mini_crm_e2e_test"
$dbPort = 55442
$apiPort = 7192

$baseUrl = "https://localhost:$apiPort"

$dbPassword = "Db!Aa9-$([Guid]::NewGuid().ToString('N'))"
$adminPassword = "Admin!Aa9-$([Guid]::NewGuid().ToString('N'))"
$salesPassword = "Sales!Aa9-$([Guid]::NewGuid().ToString('N'))"
$inactivePassword = "Inactive!Aa9-$([Guid]::NewGuid().ToString('N'))"

$connectionString = (
    "Host=127.0.0.1;Port=$dbPort;" +
    "Database=$dbName;Username=postgres;" +
    "Password=$dbPassword"
)

$environmentNames = @(
    "ASPNETCORE_ENVIRONMENT",
    "DOTNET_ENVIRONMENT",
    "ConnectionStrings__DefaultConnection",
    "AuthSeed__AdminPassword",
    "AuthSeed__SalesPassword",
    "AuthSeed__InactivePassword",
    "E2E_ADMIN_PASSWORD",
    "E2E_SALES_PASSWORD",
    "NODE_OPTIONS"
)

$originalEnvironment = @{}

foreach ($name in $environmentNames) {
    $originalEnvironment[$name] = (
        [Environment]::GetEnvironmentVariable(
            $name,
            "Process"
        )
    )
}

$originalLocation = Get-Location

$apiProcess = $null
$containerCreated = $false
$testsPassed = $false
$cleanupFailed = $false

function Write-Step {
    param([string]$Message)

    Write-Host ""
    Write-Host "=== $Message ===" -ForegroundColor Cyan
}

function Assert-ExitCode {
    param(
        [int]$ExitCode,
        [string]$Message
    )

    if ($ExitCode -ne 0) {
        throw "$Message (Exit code: $ExitCode)"
    }
}

function Assert-FreePort {
    param([int]$Port)

    $listener = Get-NetTCPConnection `
        -LocalPort $Port `
        -State Listen `
        -ErrorAction SilentlyContinue

    if ($listener) {
        throw "Port $Port is already in use."
    }
}


function Wait-Database {
    for ($attempt = 1; $attempt -le 60; $attempt++) {
        & docker exec $containerName `
            pg_isready `
            -h 127.0.0.1 `
            -p 5432 `
            -U postgres `
            -d $dbName

        if ($LASTEXITCODE -eq 0) {
            return
        }

        Start-Sleep -Seconds 1
    }

    throw "PostgreSQL did not become ready."
}


function Wait-Api {
    for ($attempt = 1; $attempt -le 60; $attempt++) {
        $apiProcess.Refresh()

        if ($apiProcess.HasExited) {
            throw "The API process exited unexpectedly."
        }

        try {
            $response = Invoke-WebRequest `
                -Uri "$baseUrl/api/health" `
                -UseBasicParsing `
                -TimeoutSec 3

            if ($response.StatusCode -eq 200) {
                $health = $response.Content |
                    ConvertFrom-Json

                if ($health.status -eq "healthy") {
                    return
                }
            }
        }
        catch {
            # The application may still be starting.
        }

        Start-Sleep -Seconds 1
    }

    throw "The API did not become healthy."
}

try {
    Write-Step "01 - Preflight"

    Set-Location $root

    foreach ($command in @(
        "docker",
        "dotnet",
        "node",
        "npm",
        "npx"
    )) {
        if (-not (Get-Command $command `
            -ErrorAction SilentlyContinue)) {
            throw "Required command not found: $command"
        }
    }

    Assert-FreePort $dbPort
    Assert-FreePort $apiPort

    & docker info --format "{{.ServerVersion}}"

    Assert-ExitCode $LASTEXITCODE `
        "Docker is unavailable."

    & dotnet dev-certs https --check --trust

    Assert-ExitCode $LASTEXITCODE `
        "A trusted HTTPS development certificate is required."

    $nodeHelp = & node --help

    if (-not ($nodeHelp |
        Select-String -SimpleMatch "--use-system-ca")) {
        throw "Node.js must support --use-system-ca."
    }

    Write-Step "02 - Configure isolated environment"

    $env:ASPNETCORE_ENVIRONMENT = "Development"
    $env:DOTNET_ENVIRONMENT = "Development"

    $env:ConnectionStrings__DefaultConnection = (
        $connectionString
    )

    $env:AuthSeed__AdminPassword = $adminPassword
    $env:AuthSeed__SalesPassword = $salesPassword
    $env:AuthSeed__InactivePassword = $inactivePassword

    $env:E2E_ADMIN_PASSWORD = $adminPassword
    $env:E2E_SALES_PASSWORD = $salesPassword

    $env:NODE_OPTIONS = "--use-system-ca"

    if (
        $env:E2E_ADMIN_PASSWORD -cne
        $env:AuthSeed__AdminPassword
    ) {
        throw "Admin credential mismatch."
    }

    if (
        $env:E2E_SALES_PASSWORD -cne
        $env:AuthSeed__SalesPassword
    ) {
        throw "Sales credential mismatch."
    }

    Write-Host "Credential consistency verified."

    Write-Step "03 - Create isolated PostgreSQL"

    & docker run --detach `
        --name $containerName `
        --publish "127.0.0.1:${dbPort}:5432" `
        --env "POSTGRES_PASSWORD=$dbPassword" `
        --env "POSTGRES_DB=$dbName" `
        postgres:17-alpine

    Assert-ExitCode $LASTEXITCODE `
        "PostgreSQL container creation failed."

    $containerCreated = $true

    Wait-Database

    $actualDatabase = & docker exec `
        -e "PGPASSWORD=$dbPassword" `
        $containerName `
        psql -X `
        -h 127.0.0.1 `
        -p 5432 `
        -U postgres `
        -d $dbName `
        -Atc "SELECT current_database();"

    Assert-ExitCode $LASTEXITCODE `
        "Database identity verification failed."

    if (
        ($actualDatabase -join "").Trim() -cne
        $dbName
    ) {
        throw "Unexpected database identity."
    }

    Write-Host "Isolated database verified."

    Write-Step "04 - Build backend"

    & dotnet build $solution `
        --configuration Release

    Assert-ExitCode $LASTEXITCODE `
        "Backend build failed."

    Write-Step "05 - Apply database migrations"

    & dotnet ef database update `
        --project $infrastructure `
        --startup-project $apiDirectory `
        --connection $connectionString `
        --configuration Release `
        --no-build

    Assert-ExitCode $LASTEXITCODE `
        "Database migration failed."

    Write-Step "06 - Seed isolated test accounts"

    & dotnet run `
        --project $apiDirectory `
        --configuration Release `
        --no-build `
        --no-launch-profile `
        -- --seed-dev-users=true

    Assert-ExitCode $LASTEXITCODE `
        "Test account seeding failed."

    $seedSql = @'
SELECT COUNT(*)
FROM "AspNetUsers"
WHERE "Email" IN (
    'selin@example.com',
    'mert@example.com',
    'ayca@example.com'
);
'@

    $seedCount = $seedSql |
        & docker exec -i $containerName `
            psql -X -U postgres `
            -d $dbName `
            -v ON_ERROR_STOP=1 `
            -At -f -

    Assert-ExitCode $LASTEXITCODE `
        "Seed verification failed."

    if (($seedCount -join "").Trim() -ne "3") {
        throw "Expected three seeded test accounts."
    }

    Write-Step "07 - Build frontend"

    Set-Location $frontend

    & npx tsc --project e2e/tsconfig.json

    Assert-ExitCode $LASTEXITCODE `
        "E2E TypeScript validation failed."

    & npm run build

    Assert-ExitCode $LASTEXITCODE `
        "Frontend build failed."

    Write-Step "08 - Start real application"

    $apiDll = Join-Path $apiDirectory `
        "bin\Release\net10.0\MiniCrm.Api.dll"

    if (-not (Test-Path $apiDll)) {
        throw "Backend assembly not found."
    }

    $apiProcess = Start-Process `
        -FilePath "dotnet" `
        -ArgumentList @(
            "`"$apiDll`"",
            "--urls=$baseUrl"
        ) `
        -WorkingDirectory $apiDirectory `
        -PassThru

    Wait-Api

    Write-Host "Backend health check passed."

    Write-Step "09 - Verify Node.js HTTPS"

    $nodeCheck = @'
fetch('https://localhost:7192/api/health')
  .then(async response => {
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const health = await response.json();

    if (health.status !== 'healthy') {
      throw new Error('Unexpected health response');
    }

    console.log('Node.js HTTPS verification passed.');
  })
  .catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
'@

    $nodeCheck | & node

    Assert-ExitCode $LASTEXITCODE `
        "Node.js HTTPS verification failed."

    Write-Step "10 - Execute browser E2E tests"

    Set-Location $frontend

    if ([string]::IsNullOrWhiteSpace($TestFilter)) {
        & npm run test:e2e
    }
    else {
        & npm run test:e2e -- --grep $TestFilter
    }

    $playwrightExitCode = $LASTEXITCODE

    if ($playwrightExitCode -ne 0) {
        Write-Step "Authentication diagnostics"

        $diagnosticSql = @'
SELECT
    "Email",
    "IsActive",
    "AccessFailedCount",
    COALESCE(
        "LockoutEnd" > NOW(),
        FALSE
    ) AS "CurrentlyLocked"
FROM "AspNetUsers"
ORDER BY "Email";
'@

        $diagnosticSql |
            & docker exec -i $containerName `
                psql -X -U postgres `
                -d $dbName `
                -v ON_ERROR_STOP=1 `
                -f -

        throw "Playwright failed with exit code $playwrightExitCode."
    }

    $testsPassed = $true
}
finally {
    Write-Step "11 - Cleanup isolated environment"

    try {
        if ($null -ne $apiProcess) {
            $apiProcess.Refresh()

            if (-not $apiProcess.HasExited) {
                Stop-Process `
                    -Id $apiProcess.Id `
                    -ErrorAction Stop

                $null = $apiProcess.WaitForExit(10000)
            }
        }
    }
    catch {
        $cleanupFailed = $true
        Write-Warning "API process cleanup failed."
    }

    try {
        if ($containerCreated) {
            & docker rm -f -v $containerName

            if ($LASTEXITCODE -ne 0) {
                $cleanupFailed = $true
                Write-Warning "Container cleanup failed."
            }
        }
    }
    catch {
        $cleanupFailed = $true
        Write-Warning "Container cleanup failed."
    }

    foreach ($name in $environmentNames) {
        [Environment]::SetEnvironmentVariable(
            $name,
            $originalEnvironment[$name],
            "Process"
        )
    }

    Set-Location $originalLocation

    Write-Host "Original environment restored."
}

if ($cleanupFailed) {
    throw "E2E environment cleanup was incomplete."
}

if ($testsPassed) {
    Write-Host ""
    Write-Host "BROWSER E2E PASSED" `
        -ForegroundColor Green
}
