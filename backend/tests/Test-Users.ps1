#Requires -Version 5.1

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [switch]$ConfirmIsolatedDatabase
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not $ConfirmIsolatedDatabase) {
    throw "Explicit confirmation of the isolated test environment is required."
}

$root = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
$apiProject = Join-Path $root "backend/MiniCrm.Api"
$infraProject = Join-Path $root "backend/MiniCrm.Infrastructure"
$solution = Join-Path $root "backend/MiniCrm.slnx"

$runId = [Guid]::NewGuid().ToString("N")
$containerName = "mini-crm-users-test-$runId"
$databaseName = "mini_crm_users_test"
$databasePort = 55439
$apiPort = 7189
$baseUrl = "https://localhost:$apiPort"

$dbPassword = "Db!Aa9-$runId"
$userPassword = "User!Aa9-$runId"

$connectionString = (
    "Host=127.0.0.1;" +
    "Port=$databasePort;" +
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
        [Environment]::GetEnvironmentVariable($name, "Process")
}

function Invoke-Native {
    param(
        [string]$Command,
        [string[]]$Arguments
    )

    & $Command @Arguments

    if ($LASTEXITCODE -ne 0) {
        throw "$Command failed with exit code $LASTEXITCODE."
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

function Test-Case {
    param(
        [string]$Name,
        [scriptblock]$Action
    )

    try {
        & $Action
        $script:passed++
        Write-Host "PASS: $Name" -ForegroundColor Green
    }
    catch {
        $script:failed++
        Write-Host "FAIL: $Name" -ForegroundColor Red
        Write-Host $_.Exception.Message -ForegroundColor Red

        # Fail fast because later tests depend on earlier state.
        throw
    }
}

function Invoke-Sql {
    param([string]$Sql)

    if (-not $script:containerCreated) {
        throw "The isolated test container does not exist."
    }

    $output = $Sql | & docker exec -i $containerName `
        psql -X -U postgres -d $databaseName `
        -v ON_ERROR_STOP=1 -At -f -

    if ($LASTEXITCODE -ne 0) {
        throw "SQL command failed in isolated test database."
    }

    return ($output -join "`n").Trim()
}

function New-Session {
    return New-Object System.Net.CookieContainer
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
        $cookieHeader = $Session.GetCookieHeader(
            [Uri]"$baseUrl$Path"
        )

        if ($cookieHeader) {
            $null = $request.Headers.TryAddWithoutValidation(
                "Cookie",
                $cookieHeader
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
        $json = $Body | ConvertTo-Json -Depth 10 -Compress

        $request.Content = [System.Net.Http.StringContent]::new(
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
                $cookie in $Response.Headers.GetValues("Set-Cookie")
            ) {
                $Session.SetCookies([Uri]$baseUrl, $cookie)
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
            Raw    = $content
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

function Assert-Status {
    param(
        $Response,
        [int]$Expected
    )

    Assert-True `
        ($Response.Status -eq $Expected) `
        "Expected HTTP $Expected; received $($Response.Status)."
}

function Get-Csrf {
    param($Session)

    $result = Invoke-Api `
        -Method GET `
        -Path "/api/auth/csrf" `
        -Session $Session

    Assert-Status $result 200

    Assert-True `
        (-not [string]::IsNullOrWhiteSpace($result.Data.token)) `
        "CSRF token was missing."

    return [string]$result.Data.token
}

function Login-Account {
    param(
        [string]$Email,
        [string]$Password = $userPassword,
        [int]$Expected = 200
    )

    $session = New-Session
    $csrf = Get-Csrf $session

    $response = Invoke-Api `
        -Method POST `
        -Path "/api/auth/login" `
        -Session $session `
        -Csrf $csrf `
        -Body @{
            email = $Email
            password = $Password
        }

    Assert-Status $response $Expected

    $authenticatedCsrf = ""

    if ($Expected -eq 200) {
        $authenticatedCsrf = Get-Csrf $session
    }

    return [PSCustomObject]@{
        Session = $session
        Csrf    = $authenticatedCsrf
        User    = $response.Data
    }
}

function Invoke-AdminWrite {
    param(
        [string]$Method,
        [string]$Path,
        $Body = $null,
        $Account = $script:admin
    )

    return Invoke-Api `
        -Method $Method `
        -Path $Path `
        -Session $Account.Session `
        -Csrf $Account.Csrf `
        -Body $Body
}

function New-TestUser {
    param(
        [string]$Email,
        [bool]$Admin = $false
    )

    $result = Invoke-AdminWrite `
        -Method POST `
        -Path "/api/users" `
        -Body @{
            name = "Integration Test User"
            email = $Email
            admin = $Admin
            password = $userPassword
        }

    Assert-Status $result 201

    return $result.Data
}

function Get-Users {
    param($Account = $script:admin)

    $result = Invoke-Api `
        -Method GET `
        -Path "/api/users" `
        -Session $Account.Session

    Assert-Status $result 200

    return @($result.Data)
}

function Assert-NoSensitiveFields {
    param($Data)

    $allowed = @("id", "name", "email", "admin", "active")

    foreach ($item in @($Data)) {
        $properties = @($item.PSObject.Properties.Name)

        Assert-True `
            ($properties.Count -eq $allowed.Count) `
            "Unexpected number of response properties."

        foreach ($property in $properties) {
            Assert-True `
                ($allowed -contains $property) `
                "Unexpected response property: $property"
        }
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

    throw "The isolated PostgreSQL container did not become ready."
}

function Wait-Api {
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        if ($apiProcess.HasExited) {
            throw "The isolated API process exited unexpectedly."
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
            # Retry while Kestrel is starting.
        }

        Start-Sleep -Seconds 1
    }

    throw "The isolated API did not become ready."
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
        throw "Required isolated test port $Port is already in use."
    }
    finally {
        $listener.Stop()
    }
}

try {
    Get-Command docker -ErrorAction Stop | Out-Null
    Get-Command dotnet -ErrorAction Stop | Out-Null

    Add-Type -AssemblyName System.Net.Http

    Assert-PortAvailable $databasePort
    Assert-PortAvailable $apiPort

    Write-Host "Building backend..." -ForegroundColor Cyan

    Invoke-Native "dotnet" @(
        "build", $solution,
        "--configuration", "Release"
    )

    Write-Host "Starting isolated PostgreSQL..." -ForegroundColor Cyan

    Invoke-Native "docker" @(
        "run", "--detach",
        "--name", $containerName,
        "--publish", "127.0.0.1:${databasePort}:5432",
        "--env", "POSTGRES_DB=$databaseName",
        "--env", "POSTGRES_PASSWORD=$dbPassword",
        "postgres:17-alpine"
    )

    $containerCreated = $true

    Wait-Database

    $env:ASPNETCORE_ENVIRONMENT = "Development"
    $env:DOTNET_ENVIRONMENT = "Development"
    $env:ASPNETCORE_URLS = $baseUrl

    $env:ConnectionStrings__DefaultConnection = $connectionString

    $env:AuthSeed__AdminPassword = $userPassword
    $env:AuthSeed__SalesPassword = $userPassword
    $env:AuthSeed__InactivePassword = $userPassword

    Write-Host "Applying existing migrations..." -ForegroundColor Cyan

    Invoke-Native "dotnet" @(
        "ef", "database", "update",
        "--project", $infraProject,
        "--startup-project", $apiProject,
        "--configuration", "Release",
        "--connection", $connectionString,
        "--no-build"
    )

    Write-Host "Seeding isolated accounts..." -ForegroundColor Cyan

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

    $databaseCheck = Invoke-Sql "SELECT current_database();"

    Assert-True `
        ($databaseCheck -eq $databaseName) `
        "Unexpected database name."

    $apiDll = Join-Path `
        $apiProject `
        "bin/Release/net10.0/MiniCrm.Api.dll"

    Assert-True `
        (Test-Path $apiDll) `
        "Backend Release assembly was not found."

    $apiProcess = Start-Process `
        -FilePath "dotnet" `
        -ArgumentList "`"$apiDll`"" `
        -WorkingDirectory $apiProject `
        -PassThru

    $handler = [System.Net.Http.HttpClientHandler]::new()
    $handler.UseCookies = $false
    $handler.AllowAutoRedirect = $false
    $handler.UseProxy = $false

    $client = [System.Net.Http.HttpClient]::new($handler)
    $client.Timeout = [TimeSpan]::FromSeconds(45)

    Wait-Api

    $admin = Login-Account "selin@example.com"
    $sales = Login-Account "mert@example.com"

    $email = "users-test-$runId@example.com"
    $updatedEmail = "updated-$runId@example.com"

    $member = $null
    $memberSession = $null
    $promotedSession = $null

    Write-Host "`nRunning user management tests..." `
        -ForegroundColor Cyan

    Test-Case "USR-01 Anonymous access" {
        $r = Invoke-Api GET "/api/users"
        Assert-Status $r 401
    }

    Test-Case "USR-02 SalesEmployee access" {
        $r = Invoke-Api `
            -Method GET `
            -Path "/api/users" `
            -Session $sales.Session

        Assert-Status $r 403
    }

    Test-Case "USR-03 Admin list" {
        $rows = @(Get-Users)

        Assert-True `
            ($rows.Count -eq 3) `
            "Expected exactly three seeded users."
    }

    Test-Case "USR-04 Create user" {
        $script:member = New-TestUser $email

        Assert-True ($member.active -eq $true) `
            "Created account must be active."

        Assert-True ($member.admin -eq $false) `
            "Created account must be SalesEmployee."
    }

    Test-Case "USR-05 Login created user" {
        $script:memberSession = Login-Account $email

        Assert-True `
            ($memberSession.User.id -eq $member.id) `
            "Unexpected authenticated account."
    }

    Test-Case "USR-06 Update name and email" {
        $r = Invoke-AdminWrite `
            -Method PUT `
            -Path "/api/users/$($member.id)" `
            -Body @{
                name = "Updated Test User"
                email = $updatedEmail
                admin = $false
            }

        Assert-Status $r 200

        Assert-True `
            ($r.Data.name -eq "Updated Test User") `
            "Name was not updated."

        Assert-True `
            ($r.Data.email -eq $updatedEmail) `
            "Email was not updated."
    }

    Test-Case "USR-07 Update role" {
        $r = Invoke-AdminWrite `
            -Method PUT `
            -Path "/api/users/$($member.id)" `
            -Body @{
                name = "Updated Test User"
                email = $updatedEmail
                admin = $true
            }

        Assert-Status $r 200

        Assert-True ($r.Data.admin -eq $true) `
            "Role was not updated."
    }

    Test-Case "USR-08 Unknown user" {
        $id = [Guid]::NewGuid()

        $r = Invoke-AdminWrite `
            -Method PATCH `
            -Path "/api/users/$id/deactivate"

        Assert-Status $r 404
    }

    Test-Case "USR-09 Duplicate email" {
        $r = Invoke-AdminWrite `
            -Method POST `
            -Path "/api/users" `
            -Body @{
                name = "Duplicate User"
                email = $updatedEmail
                admin = $false
                password = $userPassword
            }

        Assert-Status $r 409
    }

    Test-Case "USR-10 Case-insensitive duplicate" {
        $r = Invoke-AdminWrite `
            -Method POST `
            -Path "/api/users" `
            -Body @{
                name = "Duplicate User"
                email = $updatedEmail.ToUpperInvariant()
                admin = $false
                password = $userPassword
            }

        Assert-Status $r 409
    }

    Test-Case "USR-11 Weak password" {
        $r = Invoke-AdminWrite `
            -Method POST `
            -Path "/api/users" `
            -Body @{
                name = "Weak Password"
                email = "weak-$runId@example.com"
                admin = $false
                password = "weakpassword123"
            }

        Assert-Status $r 400
    }

    Test-Case "USR-12 Empty name" {
        $r = Invoke-AdminWrite `
            -Method POST `
            -Path "/api/users" `
            -Body @{
                name = "   "
                email = "empty-$runId@example.com"
                admin = $false
                password = $userPassword
            }

        Assert-Status $r 400
    }

    Test-Case "USR-13 Invalid email" {
        $r = Invoke-AdminWrite `
            -Method POST `
            -Path "/api/users" `
            -Body @{
                name = "Invalid Email"
                email = "not-an-email"
                admin = $false
                password = $userPassword
            }

        Assert-Status $r 400
    }

    Test-Case "USR-14 Missing admin field" {
        $r = Invoke-AdminWrite `
            -Method POST `
            -Path "/api/users" `
            -Body @{
                name = "Missing Role"
                email = "role-$runId@example.com"
                password = $userPassword
            }

        Assert-Status $r 400
    }

    Test-Case "USR-15 Missing CSRF" {
        $r = Invoke-Api `
            -Method PATCH `
            -Path "/api/users/$($member.id)/deactivate" `
            -Session $admin.Session

        Assert-Status $r 400
    }

    Test-Case "USR-16 Sensitive fields excluded" {
        Assert-NoSensitiveFields @(Get-Users)
        Assert-NoSensitiveFields $member
    }

    Test-Case "USR-17 Self-deactivation rejected" {
        $r = Invoke-AdminWrite `
            -Method PATCH `
            -Path "/api/users/$($admin.User.id)/deactivate"

        Assert-Status $r 409
    }

    Test-Case "USR-18 Self-demotion rejected" {
        $r = Invoke-AdminWrite `
            -Method PUT `
            -Path "/api/users/$($admin.User.id)" `
            -Body @{
                name = $admin.User.name
                email = $admin.User.email
                admin = $false
            }

        Assert-Status $r 409
    }

    Test-Case "USR-19 Role change invalidates old session" {
        $r = Invoke-Api `
            -Method GET `
            -Path "/api/auth/me" `
            -Session $memberSession.Session

        Assert-Status $r 401

        $script:promotedSession = Login-Account $updatedEmail

        Assert-True `
            ($promotedSession.User.admin -eq $true) `
            "Expected administrator role after login."

        $r = Invoke-Api `
            -Method GET `
            -Path "/api/users" `
            -Session $promotedSession.Session

        Assert-Status $r 200
    }

    Test-Case "USR-20 Deactivate user" {
        $r = Invoke-AdminWrite `
            -Method PATCH `
            -Path "/api/users/$($member.id)/deactivate"

        Assert-Status $r 200

        Assert-True `
            ($r.Data.active -eq $false) `
            "Account must be inactive."
    }

    Test-Case "USR-21 Repeated deactivation" {
        $r = Invoke-AdminWrite `
            -Method PATCH `
            -Path "/api/users/$($member.id)/deactivate"

        Assert-Status $r 200

        Assert-True `
            ($r.Data.active -eq $false) `
            "Repeated deactivation changed account state."
    }

    Test-Case "USR-22 Inactive login rejected" {
        $null = Login-Account `
            -Email $updatedEmail `
            -Expected 401
    }

    Test-Case "USR-23 Deactivation invalidates old session" {
        $r = Invoke-Api `
            -Method GET `
            -Path "/api/auth/me" `
            -Session $promotedSession.Session

        Assert-Status $r 401
    }

    Test-Case "USR-24 Concurrent administrator operations" {
        $secondEmail = "second-admin-$runId@example.com"

        $secondUser = New-TestUser `
            -Email $secondEmail `
            -Admin $true

        $secondAdmin = Login-Account $secondEmail

        $activeAdmins = @(
            Get-Users |
                Where-Object { $_.admin -and $_.active }
        )

        Assert-True `
            ($activeAdmins.Count -eq 2) `
            "Concurrency test requires exactly two active admins."

        $requestA = New-Request `
            -Method PATCH `
            -Path "/api/users/$($secondUser.id)/deactivate" `
            -Session $admin.Session `
            -Csrf $admin.Csrf

        $requestB = New-Request `
            -Method PATCH `
            -Path "/api/users/$($admin.User.id)/deactivate" `
            -Session $secondAdmin.Session `
            -Csrf $secondAdmin.Csrf

        try {
            # Start both requests before awaiting either response.
            $taskA = $client.SendAsync($requestA)
            $taskB = $client.SendAsync($requestB)

            $responseA = Read-Response `
                -Response ($taskA.GetAwaiter().GetResult()) `
                -Session $admin.Session

            $responseB = Read-Response `
                -Response ($taskB.GetAwaiter().GetResult()) `
                -Session $secondAdmin.Session

            $statuses = @(
                $responseA.Status,
                $responseB.Status
            )

            Assert-True `
                (@($statuses | Where-Object { $_ -eq 200 }).Count -eq 1) `
                "Exactly one concurrent deactivation must succeed."

            $rejected = @(
                $statuses | Where-Object { $_ -ne 200 }
            )

            Assert-True `
                ($rejected[0] -in @(401, 403, 409)) `
                "The second operation was not safely rejected."

            if ($responseA.Status -eq 200) {
                $script:survivingAdmin = $admin
            }
            else {
                $script:survivingAdmin = $secondAdmin
            }

            $remaining = @(
                Get-Users -Account $survivingAdmin |
                    Where-Object { $_.admin -and $_.active }
            )

            Assert-True `
                ($remaining.Count -eq 1) `
                "Exactly one active administrator must remain."

            $script:admin = $survivingAdmin
        }
        finally {
            $requestA.Dispose()
            $requestB.Dispose()
        }
    }

    Test-Case "USR-25 Failed role assignment rolls back creation" {
        $rollbackEmail = "rollback-$runId@example.com"

        # A test-only trigger forces role insertion to fail.
        # This trigger exists only in the disposable database.
        $setupSql = @'
CREATE FUNCTION test_reject_user_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Intentional integration test failure';
END;
$$;

CREATE TRIGGER test_reject_user_role
BEFORE INSERT ON "AspNetUserRoles"
FOR EACH ROW
EXECUTE FUNCTION test_reject_user_role();
'@

        $null = Invoke-Sql $setupSql

        try {
            $r = Invoke-AdminWrite `
                -Method POST `
                -Path "/api/users" `
                -Body @{
                    name = "Rollback Test User"
                    email = $rollbackEmail
                    admin = $false
                    password = $userPassword
                }

            Assert-Status $r 500

            $countSql = (
                'SELECT count(*) FROM "AspNetUsers" ' +
                'WHERE "Email" = ' +
                "'$rollbackEmail';"
            )

            $count = Invoke-Sql $countSql

            Assert-True `
                ($count -eq "0") `
                "Failed role assignment left an orphan user."

            $rows = @(
                Get-Users |
                    Where-Object { $_.email -eq $rollbackEmail }
            )

            Assert-True `
                ($rows.Count -eq 0) `
                "Rolled-back account appeared in API results."
        }
        finally {
            $null = Invoke-Sql @'
DROP TRIGGER IF EXISTS test_reject_user_role
ON "AspNetUserRoles";

DROP FUNCTION IF EXISTS test_reject_user_role();
'@
        }

        # Verify that the service remains usable after rollback.
        $created = New-TestUser $rollbackEmail

        Assert-True `
            ($created.email -eq $rollbackEmail) `
            "User creation did not recover after rollback."
    }

    Write-Host "`nUser management verification completed." `
        -ForegroundColor Green
}
finally {
    if ($null -ne $client) {
        $client.Dispose()
    }

    if ($null -ne $apiProcess) {
        if (-not $apiProcess.HasExited) {
            Stop-Process -Id $apiProcess.Id -Force `
                -ErrorAction SilentlyContinue

            $null = $apiProcess.WaitForExit(10000)
        }

        $apiProcess.Dispose()
    }

    if ($containerCreated) {
        Write-Host "Removing isolated test container..." `
            -ForegroundColor Cyan

        & docker rm -f -v $containerName | Out-Null

        if ($LASTEXITCODE -ne 0) {
            Write-Warning "Could not remove test container: $containerName"
        }
    }

    foreach ($name in $environmentNames) {
        [Environment]::SetEnvironmentVariable(
            $name,
            $originalEnvironment[$name],
            "Process"
        )
    }

    Write-Host "`n================================"
    Write-Host "Passed: $passed" -ForegroundColor Green
    Write-Host "Failed: $failed" -ForegroundColor Red
    Write-Host "================================"
}

if ($failed -gt 0 -or $passed -ne 25) {
    throw "User management verification did not pass all 25 tests."
}