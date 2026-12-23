$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path (
    Join-Path $PSScriptRoot "..\.."
)

Push-Location $repoRoot

try {
    Write-Host "Checking current branch..." -ForegroundColor Cyan

    $branch = (& git branch --show-current).Trim()

    if ($branch -ne "feature/backend-foundation") {
        throw "Unexpected branch: $branch"
    }

    Write-Host "PASS: correct branch" -ForegroundColor Green

    Write-Host "Checking .env protection..." -ForegroundColor Cyan

    $ignored = & git check-ignore .env

    if ($LASTEXITCODE -ne 0 -or $ignored -ne ".env") {
        throw ".env is not ignored by Git"
    }

    $tracked = & git ls-files -- .env

    if ($tracked) {
        throw ".env is tracked by Git"
    }

    Write-Host "PASS: .env is not tracked" -ForegroundColor Green

    Write-Host "Building backend..." -ForegroundColor Cyan

    & dotnet build backend/MiniCrm.slnx -c Release

    if ($LASTEXITCODE -ne 0) {
        throw "Backend Release Build failed"
    }

    Write-Host "PASS: Release Build" -ForegroundColor Green

    Write-Host "Checking migrations..." -ForegroundColor Cyan

    & dotnet tool run dotnet-ef migrations list `
        --project backend/MiniCrm.Infrastructure `
        --startup-project backend/MiniCrm.Api `
        --context ApplicationDbContext

    if ($LASTEXITCODE -ne 0) {
        throw "EF Core migration list failed"
    }

    Write-Host "PASS: migrations command" -ForegroundColor Green

    Write-Host "Running PostgreSQL schema tests..." -ForegroundColor Cyan

    $sqlPath = Join-Path $PSScriptRoot "schema-smoke.sql"

    if (-not (Test-Path $sqlPath)) {
        throw "SQL test file was not found"
    }

    $sql = Get-Content $sqlPath -Raw

    $sql | docker compose exec -T postgres sh -c `
        'PGPASSWORD="$POSTGRES_PASSWORD" psql -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -f -'

    if ($LASTEXITCODE -ne 0) {
        throw "PostgreSQL schema tests failed"
    }

    Write-Host "PASS: PostgreSQL schema tests" -ForegroundColor Green

    Write-Host "Checking whitespace errors..." -ForegroundColor Cyan

    & git diff --check

    if ($LASTEXITCODE -ne 0) {
        throw "Git whitespace check failed"
    }

    Write-Host "PASS: Git diff check" -ForegroundColor Green

    Write-Host ""
    Write-Host "Backend Foundation checks completed." `
        -ForegroundColor Green
}
finally {
    Pop-Location
}