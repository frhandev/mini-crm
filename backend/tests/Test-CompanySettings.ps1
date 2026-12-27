#Requires -Version 5.1

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [switch]$ConfirmIsolatedDatabase
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not $ConfirmIsolatedDatabase) {
    throw "Isolated database confirmation is required."
}

$root = (Resolve-Path (
        Join-Path $PSScriptRoot "../.."
    )).Path

$apiProject = Join-Path $root "backend/MiniCrm.Api"
$infraProject = Join-Path $root "backend/MiniCrm.Infrastructure"
$solution = Join-Path $root "backend/MiniCrm.slnx"

$runId = [Guid]::NewGuid().ToString("N")
$containerName = "mini-crm-settings-test-$runId"
$databaseName = "mini_crm_settings_test"

$dbPort = 55440
$apiPort = 7190
$baseUrl = "https://localhost:$apiPort"

$dbPassword = "Db!Aa9-$runId"
$userPassword = "User!Aa9-$runId"

$connectionString = (
    "Host=127.0.0.1;" +
    "Port=$dbPort;" +
    "Database=$databaseName;" +
    "Username=postgres;" +
    "Password=$dbPassword"
)

$passed = 0
$failed = 0
$containerCreated = $false
$apiProcess = $null
$client = $null

$environmentNames = @(
    "ASPNETCORE_ENVIRONMENT",
    "DOTNET_ENVIRONMENT",
    "ASPNETCORE_URLS",
    "ConnectionStrings__DefaultConnection",
    "AuthSeed__AdminPassword",
    "AuthSeed__SalesPassword",
    "AuthSeed__InactivePassword"
)

$originalEnvironment = @{}

foreach ($name in $environmentNames) {
    $originalEnvironment[$name] =
    [Environment]::GetEnvironmentVariable(
        $name,
        "Process"
    )
}

function Invoke-Native {
    param(
        [string]$Command,
        [string[]]$Arguments
    )

    & $Command @Arguments

    if ($LASTEXITCODE -ne 0) {
        throw "$Command failed: $LASTEXITCODE"
    }
}

function Assert-True {
    param(
        [bool]$Condition,
        [string]$Message
    )

    if (-not $Condition) {
        throw $Message
    }
}

function Assert-Status {
    param(
        $Response,
        [int]$Expected
    )

    Assert-True `
    ($Response.Status -eq $Expected) `
        "Expected HTTP $Expected; received $($Response.Status)."
}

function Test-Case {
    param(
        [string]$Name,
        [scriptblock]$Action
    )

    try {
        & $Action

        $script:passed++

        Write-Host "PASS: $Name" `
            -ForegroundColor Green
    }
    catch {
        $script:failed++

        Write-Host "FAIL: $Name" `
            -ForegroundColor Red

        Write-Host $_.Exception.Message `
            -ForegroundColor Red

        throw
    }
}

function Assert-PortAvailable {
    param([int]$Port)

    $listener = [System.Net.Sockets.TcpListener]::new(
        [System.Net.IPAddress]::Loopback,
        $Port
    )

    try {
        $listener.Start()
    }
    catch {
        throw "Test port $Port is already in use."
    }
    finally {
        $listener.Stop()
    }
}

function Invoke-Sql {
    param([string]$Sql)

    if (-not $script:containerCreated) {
        throw "Isolated container is unavailable."
    }

    $output = $Sql | & docker exec -i $containerName `
        psql -X -U postgres -d $databaseName `
        -v ON_ERROR_STOP=1 -At -f -

    if ($LASTEXITCODE -ne 0) {
        throw "SQL execution failed."
    }

    return ($output -join "`n").Trim()
}

function Get-SettingsCount {
    return [int](Invoke-Sql `
            'SELECT count(*) FROM "CompanySettings";')
}

function New-Request {
    param(
        [string]$Method,
        [string]$Path,
        $Session = $null,
        $Body = $null,
        [string]$Csrf = ""
    )

    $request = [System.Net.Http.HttpRequestMessage]::new(
        [System.Net.Http.HttpMethod]::new($Method),
        "$baseUrl$Path"
    )

    if ($null -ne $Session) {
        $cookies = $Session.GetCookieHeader(
            [Uri]"$baseUrl$Path"
        )

        if ($cookies) {
            $null = $request.Headers.TryAddWithoutValidation(
                "Cookie",
                $cookies
            )
        }
    }

    if ($Csrf) {
        $null = $request.Headers.TryAddWithoutValidation(
            "X-CSRF-TOKEN",
            $Csrf
        )
    }

    if ($null -ne $Body) {
        $json = $Body | ConvertTo-Json `
            -Depth 10 -Compress

        $request.Content =
        [System.Net.Http.StringContent]::new(
            $json,
            [System.Text.Encoding]::UTF8,
            "application/json"
        )
    }

    return $request
}

function Read-Response {
    param(
        $Response,
        $Session = $null
    )

    try {
        if (
            $null -ne $Session -and
            $Response.Headers.Contains("Set-Cookie")
        ) {
            foreach (
                $cookie in $Response.Headers.GetValues(
                    "Set-Cookie"
                )
            ) {
                $Session.SetCookies(
                    [Uri]$baseUrl,
                    $cookie
                )
            }
        }

        $content = $Response.Content.ReadAsStringAsync().
        GetAwaiter().GetResult()

        $data = $null

        if (-not [string]::IsNullOrWhiteSpace($content)) {
            try {
                $data = $content | ConvertFrom-Json
            }
            catch {
                $data = $content
            }
        }

        return [PSCustomObject]@{
            Status = [int]$Response.StatusCode
            Data   = $data
        }
    }
    finally {
        $Response.Dispose()
    }
}

function Invoke-Api {
    param(
        [string]$Method,
        [string]$Path,
        $Session = $null,
        $Body = $null,
        [string]$Csrf = ""
    )

    $request = New-Request `
        -Method $Method `
        -Path $Path `
        -Session $Session `
        -Body $Body `
        -Csrf $Csrf

    try {
        $response = $client.SendAsync($request).
        GetAwaiter().GetResult()

        return Read-Response `
            -Response $response `
            -Session $Session
    }
    finally {
        $request.Dispose()
    }
}

function Get-Csrf {
    param($Session)

    $result = Invoke-Api `
        -Method GET `
        -Path "/api/auth/csrf" `
        -Session $Session

    Assert-Status $result 200

    Assert-True `
    (-not [string]::IsNullOrWhiteSpace(
            $result.Data.token
        )) `
        "CSRF token is missing."

    return [string]$result.Data.token
}

function Login-Account {
    param([string]$Email)

    $session = New-Object System.Net.CookieContainer

    $csrf = Get-Csrf $session

    $response = Invoke-Api `
        -Method POST `
        -Path "/api/auth/login" `
        -Session $session `
        -Csrf $csrf `
        -Body @{
        email    = $Email
        password = $userPassword
    }

    Assert-Status $response 200

    return [PSCustomObject]@{
        Session = $session
        Csrf    = (Get-Csrf $session)
        User    = $response.Data
    }
}

function Get-Settings {
    param($Account = $script:admin)

    return Invoke-Api `
        -Method GET `
        -Path "/api/settings/company" `
        -Session $Account.Session
}

function Set-Settings {
    param(
        $Body,
        $Account = $script:admin
    )

    return Invoke-Api `
        -Method PUT `
        -Path "/api/settings/company" `
        -Session $Account.Session `
        -Csrf $Account.Csrf `
        -Body $Body
}

function Assert-Settings {
    param(
        $Data,
        [string]$CompanyName,
        [string]$ContactEmail
    )

    Assert-True `
    ($Data.companyName -ceq $CompanyName) `
        "Unexpected company name."

    Assert-True `
    ($Data.contactEmail -ceq $ContactEmail) `
        "Unexpected contact email."

    Assert-True `
    ($Data.language -ceq "tr-TR") `
        "Unexpected language."

    Assert-True `
    ($Data.currency -ceq "TRY") `
        "Unexpected currency."

    $allowed = @(
        "companyName",
        "contactEmail",
        "language",
        "currency"
    )

    $properties = @($Data.PSObject.Properties.Name)

    Assert-True `
    ($properties.Count -eq 4) `
        "Unexpected response property count."

    foreach ($property in $properties) {
        Assert-True `
        ($allowed -contains $property) `
            "Unexpected property: $property"
    }
}

function Wait-Database {
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        & docker exec $containerName `
            pg_isready -U postgres -d $databaseName `
            2>$null | Out-Null

        if ($LASTEXITCODE -eq 0) {
            return
        }

        Start-Sleep -Seconds 1
    }

    throw "PostgreSQL did not become ready."
}

function Wait-Api {
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        if ($script:apiProcess.HasExited) {
            throw "Test API exited unexpectedly."
        }

        try {
            $result = Invoke-Api `
                -Method GET `
                -Path "/api/health"

            if ($result.Status -eq 200) {
                return
            }
        }
        catch {
            # Retry while the API is starting.
        }

        Start-Sleep -Seconds 1
    }

    throw "Test API did not become ready."
}

function Start-TestApi {
    $apiDll = Join-Path `
        $apiProject `
        "bin/Release/net10.0/MiniCrm.Api.dll"

    Assert-True `
    (Test-Path $apiDll) `
        "Release API assembly is missing."

    $script:apiProcess = Start-Process `
        -FilePath "dotnet" `
        -ArgumentList "`"$apiDll`"" `
        -WorkingDirectory $apiProject `
        -PassThru

    Wait-Api
}

function Stop-TestApi {
    if ($null -ne $script:apiProcess) {
        if (-not $script:apiProcess.HasExited) {
            Stop-Process `
                -Id $script:apiProcess.Id `
                -Force `
                -ErrorAction SilentlyContinue

            $exited = $script:apiProcess.WaitForExit(10000)

            if (-not $exited) {
                throw "Test API did not stop."
            }
        }

        $script:apiProcess.Dispose()
        $script:apiProcess = $null
    }
}

try {
    Get-Command docker -ErrorAction Stop | Out-Null
    Get-Command dotnet -ErrorAction Stop | Out-Null

    Add-Type -AssemblyName System.Net.Http

    Assert-PortAvailable $dbPort
    Assert-PortAvailable $apiPort

    Write-Host "Building backend..." `
        -ForegroundColor Cyan

    Invoke-Native "dotnet" @(
        "build",
        $solution,
        "--configuration",
        "Release"
    )

    Write-Host "Starting isolated PostgreSQL..." `
        -ForegroundColor Cyan

    Invoke-Native "docker" @(
        "run",
        "--detach",
        "--name", $containerName,
        "--publish", "127.0.0.1:${dbPort}:5432",
        "--env", "POSTGRES_DB=$databaseName",
        "--env", "POSTGRES_PASSWORD=$dbPassword",
        "postgres:17-alpine"
    )

    $containerCreated = $true

    Wait-Database

    $env:ASPNETCORE_ENVIRONMENT = "Development"
    $env:DOTNET_ENVIRONMENT = "Development"
    $env:ASPNETCORE_URLS = $baseUrl

    $env:ConnectionStrings__DefaultConnection =
    $connectionString

    $env:AuthSeed__AdminPassword = $userPassword
    $env:AuthSeed__SalesPassword = $userPassword
    $env:AuthSeed__InactivePassword = $userPassword

    Invoke-Native "dotnet" @(
        "ef", "database", "update",
        "--project", $infraProject,
        "--startup-project", $apiProject,
        "--configuration", "Release",
        "--connection", $connectionString,
        "--no-build"
    )

    Invoke-Native "dotnet" @(
        "run",
        "--project", $apiProject,
        "--configuration", "Release",
        "--no-build",
        "--no-launch-profile",
        "--",
        "--seed-dev-users=true",
        "--ConnectionStrings:DefaultConnection=$connectionString"
    )

    Assert-True `
    ((Invoke-Sql "SELECT current_database();") -eq $databaseName) `
        "Unexpected database."

    $handler = [System.Net.Http.HttpClientHandler]::new()
    $handler.UseCookies = $false
    $handler.AllowAutoRedirect = $false
    $handler.UseProxy = $false

    $client = [System.Net.Http.HttpClient]::new($handler)
    $client.Timeout = [TimeSpan]::FromSeconds(45)

    Start-TestApi

    $admin = Login-Account "selin@example.com"
    $sales = Login-Account "mert@example.com"

    $validBody = @{
        companyName  = "Mini CRM Test Company"
        contactEmail = "contact@example.com"
    }

    $updatedBody = @{
        companyName  = "Updated Test Company"
        contactEmail = "updated@example.com"
    }

    Write-Host "`nRunning company settings tests..." `
        -ForegroundColor Cyan

    Test-Case "SET-01 Anonymous GET" {
        $r = Invoke-Api GET "/api/settings/company"

        Assert-Status $r 401
    }

    Test-Case "SET-02 Anonymous PUT" {
        $r = Invoke-Api `
            -Method PUT `
            -Path "/api/settings/company" `
            -Body $validBody

        Assert-Status $r 401
    }

    Test-Case "SET-03 SalesEmployee GET" {
        $r = Get-Settings -Account $sales

        Assert-Status $r 403
    }

    Test-Case "SET-04 SalesEmployee PUT" {
        $r = Set-Settings `
            -Body $validBody `
            -Account $sales

        Assert-Status $r 403
    }

    Test-Case "SET-05 Admin GET defaults" {
        $r = Get-Settings

        Assert-Status $r 200

        # Unicode-safe construction for PowerShell 5.1.
        $defaultName = (
            "Yakamoz " +
            [char]0x00C7 +
            [char]0x00F6 +
            "z" +
            [char]0x00FC +
            "mleri"
        )

        Assert-Settings `
            $r.Data `
            $defaultName `
            "bilgi@example.com"
    }

    Test-Case "SET-06 GET does not write" {
        Assert-True `
        ((Get-SettingsCount) -eq 0) `
            "GET unexpectedly inserted settings."
    }

    Test-Case "SET-07 PUT without CSRF" {
        $r = Invoke-Api `
            -Method PUT `
            -Path "/api/settings/company" `
            -Session $admin.Session `
            -Body $validBody

        Assert-Status $r 400
    }

    Test-Case "SET-08 Empty company name" {
        $r = Set-Settings @{
            companyName  = "   "
            contactEmail = "contact@example.com"
        }

        Assert-Status $r 400
    }

    Test-Case "SET-09 Invalid email" {
        $r = Set-Settings @{
            companyName  = "Test Company"
            contactEmail = "invalid-email"
        }

        Assert-Status $r 400
    }

    Test-Case "SET-10 Company name too long" {
        $r = Set-Settings @{
            companyName  = ("A" * 151)
            contactEmail = "contact@example.com"
        }

        Assert-Status $r 400
    }

    Test-Case "SET-11 Email too long" {
        $r = Set-Settings @{
            companyName  = "Test Company"
            contactEmail = (("a" * 255) + "@example.com")
        }

        Assert-Status $r 400
    }

    Test-Case "SET-12 Missing required field" {
        $r = Set-Settings @{
            companyName = "Test Company"
        }

        Assert-Status $r 400

        Assert-True `
        ((Get-SettingsCount) -eq 0) `
            "Invalid requests created a settings record."
    }

    Test-Case "SET-13 First PUT" {
        $r = Set-Settings @{
            companyName  = "  Mini CRM Test Company  "
            contactEmail = "contact@example.com"
        }

        Assert-Status $r 200

        Assert-Settings `
            $r.Data `
            $validBody.companyName `
            $validBody.contactEmail

        Assert-True `
        ((Get-SettingsCount) -eq 1) `
            "First PUT did not create exactly one record."
    }

    Test-Case "SET-14 GET persisted settings" {
        $r = Get-Settings

        Assert-Status $r 200

        Assert-Settings `
            $r.Data `
            $validBody.companyName `
            $validBody.contactEmail
    }

    Test-Case "SET-15 Update existing settings" {
        $r = Set-Settings $updatedBody

        Assert-Status $r 200

        Assert-Settings `
            $r.Data `
            $updatedBody.companyName `
            $updatedBody.contactEmail
    }

    Test-Case "SET-16 Singleton record" {
        Assert-True `
        ((Get-SettingsCount) -eq 1) `
            "More than one settings record exists."

        $id = Invoke-Sql `
            'SELECT "Id" FROM "CompanySettings";'

        Assert-True `
        ($id -eq "1") `
            "Settings record must have Id = 1."
    }

    Test-Case "SET-17 Mass assignment protection" {
        $r = Set-Settings @{
            id           = 99
            companyName  = $updatedBody.companyName
            contactEmail = $updatedBody.contactEmail
            language     = "en-US"
            currency     = "USD"
        }

        Assert-Status $r 200

        Assert-Settings `
            $r.Data `
            $updatedBody.companyName `
            $updatedBody.contactEmail

        $id = Invoke-Sql `
            'SELECT "Id" FROM "CompanySettings";'

        Assert-True `
        ($id -eq "1") `
            "Mass assignment modified the singleton ID."

        Assert-True `
        ((Get-SettingsCount) -eq 1) `
            "Mass assignment created another record."
    }

    Test-Case "SET-18 Persistence after restart" {
        Stop-TestApi

        Start-TestApi

        $script:admin = Login-Account "selin@example.com"

        $r = Get-Settings

        Assert-Status $r 200

        Assert-Settings `
            $r.Data `
            $updatedBody.companyName `
            $updatedBody.contactEmail
    }

    Test-Case "SET-19 Invalid update preserves data" {
        $r = Set-Settings @{
            companyName  = "Invalid Update"
            contactEmail = "invalid"
        }

        Assert-Status $r 400

        $current = Get-Settings

        Assert-Status $current 200

        Assert-Settings `
            $current.Data `
            $updatedBody.companyName `
            $updatedBody.contactEmail
    }

    Test-Case "SET-20 Concurrent initial writes" {
        # Safe only because this database is disposable.
        $null = Invoke-Sql `
            'DELETE FROM "CompanySettings";'

        Assert-True `
        ((Get-SettingsCount) -eq 0) `
            "Concurrency test requires an empty table."

        $secondSession = Login-Account "selin@example.com"

        $bodyA = @{
            companyName  = "Concurrent Company A"
            contactEmail = "a@example.com"
        }

        $bodyB = @{
            companyName  = "Concurrent Company B"
            contactEmail = "b@example.com"
        }

        $requestA = New-Request `
            -Method PUT `
            -Path "/api/settings/company" `
            -Session $admin.Session `
            -Csrf $admin.Csrf `
            -Body $bodyA

        $requestB = New-Request `
            -Method PUT `
            -Path "/api/settings/company" `
            -Session $secondSession.Session `
            -Csrf $secondSession.Csrf `
            -Body $bodyB

        try {
            $taskA = $client.SendAsync($requestA)
            $taskB = $client.SendAsync($requestB)

            $rA = Read-Response `
                -Response ($taskA.GetAwaiter().GetResult()) `
                -Session $admin.Session

            $rB = Read-Response `
                -Response ($taskB.GetAwaiter().GetResult()) `
                -Session $secondSession.Session

            Assert-Status $rA 200
            Assert-Status $rB 200

            Assert-Settings `
                $rA.Data `
                $bodyA.companyName `
                $bodyA.contactEmail

            Assert-Settings `
                $rB.Data `
                $bodyB.companyName `
                $bodyB.contactEmail

            Assert-True `
            ((Get-SettingsCount) -eq 1) `
                "Concurrent writes violated singleton invariant."

            $current = Get-Settings

            Assert-Status $current 200

            $matchesA = (
                $current.Data.companyName -eq $bodyA.companyName -and
                $current.Data.contactEmail -eq $bodyA.contactEmail
            )

            $matchesB = (
                $current.Data.companyName -eq $bodyB.companyName -and
                $current.Data.contactEmail -eq $bodyB.contactEmail
            )

            Assert-True `
            ($matchesA -or $matchesB) `
                "Concurrent writes produced inconsistent settings."

            $id = Invoke-Sql `
                'SELECT "Id" FROM "CompanySettings";'

            Assert-True `
            ($id -eq "1") `
                "Concurrent writes changed singleton ID."
        }
        finally {
            $requestA.Dispose()
            $requestB.Dispose()
        }
    }

    Write-Host "`nCompany settings verification completed." `
        -ForegroundColor Green
}
finally {
    try {
        if ($null -ne $client) {
            $client.Dispose()
        }

        Stop-TestApi
    }
    finally {
        try {
            if ($containerCreated) {
                Write-Host "Removing isolated container..." `
                    -ForegroundColor Cyan

                & docker rm -f -v $containerName | Out-Null

                if ($LASTEXITCODE -ne 0) {
                    Write-Warning `
                        "Could not remove $containerName"
                }
            }
        }
        finally {
            foreach ($name in $environmentNames) {
                [Environment]::SetEnvironmentVariable(
                    $name,
                    $originalEnvironment[$name],
                    "Process"
                )
            }
        }
    }

    Write-Host "`n================================"
    Write-Host "Passed: $passed" -ForegroundColor Green
    Write-Host "Failed: $failed" -ForegroundColor Red
    Write-Host "================================"
}

if ($failed -gt 0 -or $passed -ne 20) {
    throw "Company settings verification failed."
}