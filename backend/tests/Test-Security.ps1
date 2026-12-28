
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
$containerName = "mini-crm-security-test-$runId"
$databaseName = "mini_crm_security_test"

$dbPort = 55441
$apiPort = 7191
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
        throw "Required test port $Port is unavailable."
    }
    finally {
        $listener.Stop()
    }
}

function Invoke-Sql {
    param([string]$Sql)

    if (-not $script:containerCreated) {
        throw "Isolated database is unavailable."
    }

    $output = $Sql | & docker exec -i $containerName `
        psql -X -U postgres -d $databaseName `
        -v ON_ERROR_STOP=1 -At -f -

    if ($LASTEXITCODE -ne 0) {
        throw "Isolated SQL verification failed."
    }

    return ($output -join "`n").Trim()
}

function New-Request {
    param(
        [string]$Method,
        [string]$Path,
        $Account = $null,
        $Body = $null,
        [string]$IfMatch = "",
        [switch]$NoCsrf,
        [string]$OverrideCsrf = ""
    )

    $request = [System.Net.Http.HttpRequestMessage]::new(
        [System.Net.Http.HttpMethod]::new($Method),
        "$baseUrl$Path"
    )

    if ($null -ne $Account) {
        $cookie = $Account.Session.GetCookieHeader(
            [Uri]"$baseUrl$Path"
        )

        if ($cookie) {
            $null = $request.Headers.TryAddWithoutValidation(
                "Cookie",
                $cookie
            )
        }

        if (-not $NoCsrf -and $Method -ne "GET") {
            $token = $Account.Csrf

            if ($OverrideCsrf) {
                $token = $OverrideCsrf
            }

            if ($token) {
                $null = $request.Headers.TryAddWithoutValidation(
                    "X-CSRF-TOKEN",
                    $token
                )
            }
        }
    }

    if ($IfMatch) {
        $null = $request.Headers.TryAddWithoutValidation(
            "If-Match",
            $IfMatch
        )
    }

    if ($null -ne $Body) {
        $json = $Body | ConvertTo-Json -Depth 10 -Compress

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
        $Account = $null
    )

    try {
        if (
            $null -ne $Account -and
            $Response.Headers.Contains("Set-Cookie")
        ) {
            foreach (
                $cookie in $Response.Headers.GetValues(
                    "Set-Cookie"
                )
            ) {
                $Account.Session.SetCookies(
                    [Uri]$baseUrl,
                    $cookie
                )
            }
        }

        $raw = $Response.Content.ReadAsStringAsync().
            GetAwaiter().GetResult()

        $data = $null

        if (-not [string]::IsNullOrWhiteSpace($raw)) {
            try {
                $data = $raw | ConvertFrom-Json
            }
            catch {
                $data = $raw
            }
        }

        $etag = ""

        if ($null -ne $Response.Headers.ETag) {
            $etag = $Response.Headers.ETag.ToString()
        }

        $noStore = (
            $null -ne $Response.Headers.CacheControl -and
            $Response.Headers.CacheControl.NoStore
        )

        return [PSCustomObject]@{
            Status  = [int]$Response.StatusCode
            Data    = $data
            Raw     = $raw
            ETag    = $etag
            NoStore = $noStore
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
        $Account = $null,
        $Body = $null,
        [string]$IfMatch = "",
        [switch]$NoCsrf,
        [string]$OverrideCsrf = ""
    )

    $request = New-Request `
        -Method $Method `
        -Path $Path `
        -Account $Account `
        -Body $Body `
        -IfMatch $IfMatch `
        -NoCsrf:$NoCsrf `
        -OverrideCsrf $OverrideCsrf

    try {
        $response = $client.SendAsync($request).
            GetAwaiter().GetResult()

        return Read-Response $response $Account
    }
    finally {
        $request.Dispose()
    }
}

function Get-Csrf {
    param($Account)

    $response = Invoke-Api GET "/api/auth/csrf" $Account

    Assert-Status $response 200

    Assert-True `
        (-not [string]::IsNullOrWhiteSpace(
            $response.Data.token
        )) `
        "CSRF token is missing."

    return [string]$response.Data.token
}

function Login-Account {
    param([string]$Email)

    $account = [PSCustomObject]@{
        Session = New-Object System.Net.CookieContainer
        Csrf    = ""
        User    = $null
    }

    $account.Csrf = Get-Csrf $account

    $response = Invoke-Api POST "/api/auth/login" `
        $account @{
            email    = $Email
            password = $userPassword
        }

    Assert-Status $response 200

    $account.User = $response.Data
    $account.Csrf = Get-Csrf $account

    return $account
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

    throw "Isolated PostgreSQL did not become ready."
}

function Wait-Api {
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        if ($apiProcess.HasExited) {
            throw "Isolated API exited unexpectedly."
        }

        try {
            $response = Invoke-Api GET "/api/health"

            if ($response.Status -eq 200) {
                return
            }
        }
        catch {
            # Retry while Kestrel starts.
        }

        Start-Sleep -Seconds 1
    }

    throw "Isolated API did not become ready."
}

function Start-TestApi {
    $apiDll = Join-Path `
        $apiProject `
        "bin/Release/net10.0/MiniCrm.Api.dll"

    Assert-True `
        (Test-Path $apiDll) `
        "Backend assembly is missing."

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
                -Force

            $script:apiProcess.WaitForExit()
        }

        $script:apiProcess.Dispose()
        $script:apiProcess = $null
    }
}

function Assert-NoSensitiveFields {
    param($Data)

    foreach ($item in @($Data)) {
        $properties = @(
            $item.PSObject.Properties.Name
        )

        $allowed = @(
            "id",
            "name",
            "email",
            "admin",
            "active"
        )

        Assert-True `
            ($properties.Count -eq $allowed.Count) `
            "Unexpected account response properties."

        foreach ($property in $properties) {
            Assert-True `
                ($allowed -contains $property) `
                "Unexpected account field: $property"
        }
    }
}

function Assert-SafeError {
    param($Response)

    $forbidden = (
        '(?i)password\s*=|' +
        'connectionstring|' +
        'passwordhash|' +
        'securitystamp|' +
        'stacktrace|' +
        'NpgsqlException|' +
        'PostgresException'
    )

    Assert-True `
        ($Response.Raw -notmatch $forbidden) `
        "Potential sensitive error disclosure."
}

function Invoke-ConcurrentPair {
    param(
        $RequestA,
        $RequestB,
        $AccountA,
        $AccountB
    )

    try {
        $taskA = $client.SendAsync($RequestA)
        $taskB = $client.SendAsync($RequestB)

        $responseA = $taskA.GetAwaiter().GetResult()
        $responseB = $taskB.GetAwaiter().GetResult()

        $resultA = Read-Response $responseA $AccountA
        $resultB = Read-Response $responseB $AccountB

        return @($resultA, $resultB)
    }
    finally {
        $RequestA.Dispose()
        $RequestB.Dispose()
    }
}

function Assert-ConcurrentConflict {
    param($Results)

    $statuses = @(
        $Results |
            ForEach-Object { $_.Status } |
            Sort-Object
    )

    Assert-True `
        (($statuses -join ",") -eq "200,412") `
        "Expected one successful update and one stale update."
}

try {
    Get-Command docker -ErrorAction Stop | Out-Null
    Get-Command dotnet -ErrorAction Stop | Out-Null

    Add-Type -AssemblyName System.Net.Http

    Assert-PortAvailable $dbPort
    Assert-PortAvailable $apiPort

    Invoke-Native "dotnet" @(
        "build",
        $solution,
        "--configuration",
        "Release"
    )

    Invoke-Native "docker" @(
        "run",
        "--detach",
        "--name",
        $containerName,
        "--publish",
        "127.0.0.1:${dbPort}:5432",
        "--env",
        "POSTGRES_DB=$databaseName",
        "--env",
        "POSTGRES_PASSWORD=$dbPassword",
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
        "ef",
        "database",
        "update",
        "--project",
        $infraProject,
        "--startup-project",
        $apiProject,
        "--configuration",
        "Release",
        "--connection",
        $connectionString,
        "--no-build"
    )

    Invoke-Native "dotnet" @(
        "run",
        "--project",
        $apiProject,
        "--configuration",
        "Release",
        "--no-build",
        "--no-launch-profile",
        "--",
        "--seed-dev-users=true",
        "--ConnectionStrings:DefaultConnection=$connectionString"
    )

    Assert-True `
        ((Invoke-Sql "SELECT current_database();") -eq
            $databaseName) `
        "Unexpected database."

    $handler = [System.Net.Http.HttpClientHandler]::new()

    $handler.UseCookies = $false
    $handler.AllowAutoRedirect = $false
    $handler.UseProxy = $false

    $client = [System.Net.Http.HttpClient]::new(
        $handler
    )

    $client.Timeout = [TimeSpan]::FromSeconds(45)

    Start-TestApi

    $admin = Login-Account "selin@example.com"
    $sales = Login-Account "mert@example.com"

    $customerBody = @{
        name        = "Security Test Customer"
        companyName = "Security Test Company"
        email       = "security@example.com"
        phone       = "123456789"
    }

    $customer = $null
    $quotation = $null

    Write-Host "`nRunning security tests..." `
        -ForegroundColor Cyan

    # Authentication and authorization

    Test-Case "SEC-01 Anonymous customers denied" {
        Assert-Status `
            (Invoke-Api GET "/api/customers") `
            401
    }

    Test-Case "SEC-02 Anonymous quotations denied" {
        Assert-Status `
            (Invoke-Api GET "/api/quotations") `
            401
    }

    Test-Case "SEC-03 Anonymous users denied" {
        Assert-Status `
            (Invoke-Api GET "/api/users") `
            401
    }

    Test-Case "SEC-04 Anonymous settings denied" {
        Assert-Status `
            (Invoke-Api GET "/api/settings/company") `
            401
    }

    Test-Case "SEC-05 Anonymous customer creation denied" {
        Assert-Status `
            (Invoke-Api POST "/api/customers" `
                $null $customerBody) `
            401
    }

    Test-Case "SEC-06 Sales cannot list users" {
        Assert-Status `
            (Invoke-Api GET "/api/users" $sales) `
            403
    }

    Test-Case "SEC-07 Sales cannot create users" {
        $response = Invoke-Api POST "/api/users" `
            $sales @{
                name     = "Unauthorized User"
                email    = "unauthorized@example.com"
                admin    = $true
                password = $userPassword
            }

        Assert-Status $response 403
    }

    Test-Case "SEC-08 Sales cannot read settings" {
        Assert-Status `
            (Invoke-Api GET "/api/settings/company" $sales) `
            403
    }

    Test-Case "SEC-09 Sales cannot change settings" {
        $response = Invoke-Api PUT `
            "/api/settings/company" `
            $sales @{
                companyName  = "Unauthorized Company"
                contactEmail = "unauthorized@example.com"
            }

        Assert-Status $response 403

        Assert-True `
            ((Invoke-Sql 'SELECT COUNT(*) FROM "CompanySettings";') -eq "0") `
            "Unauthorized settings mutation."
    }

    Test-Case "SEC-10 Forbidden response preserves session" {
        $response = Invoke-Api GET "/api/auth/me" $sales

        Assert-Status $response 200

        Assert-True `
            ($response.Data.admin -eq $false) `
            "Sales role changed unexpectedly."
    }

    # CSRF and input security

    Test-Case "SEC-11 Missing CSRF rejects customer creation" {
        $response = Invoke-Api POST "/api/customers" `
            $sales $customerBody -NoCsrf

        Assert-Status $response 400

        Assert-True `
            ((Invoke-Sql 'SELECT COUNT(*) FROM "Customers";') -eq "0") `
            "Rejected request modified database."
    }

    Test-Case "SEC-12 Invalid CSRF rejects customer creation" {
        $response = Invoke-Api POST "/api/customers" `
            $sales $customerBody `
            -OverrideCsrf "invalid-test-token"

        Assert-Status $response 400

        Assert-True `
            ((Invoke-Sql 'SELECT COUNT(*) FROM "Customers";') -eq "0") `
            "Invalid CSRF request modified database."
    }

    Test-Case "SEC-13 Cross-session CSRF rejected" {
        $response = Invoke-Api POST "/api/customers" `
            $sales $customerBody `
            -OverrideCsrf $admin.Csrf

        Assert-Status $response 400

        Assert-True `
            ((Invoke-Sql 'SELECT COUNT(*) FROM "Customers";') -eq "0") `
            "Cross-session token modified database."
    }

    Test-Case "SEC-14 Customer mass assignment rejected" {
        $body = $customerBody.Clone()

        $forcedId = [Guid]::NewGuid().ToString()

        $body.id = $forcedId
        $body.isArchived = $true
        $body.createdAt = "2000-01-01T00:00:00Z"

        $response = Invoke-Api POST "/api/customers" `
            $sales $body

        Assert-Status $response 201

        Assert-True `
            ($response.Data.id -ne $forcedId) `
            "Client controlled customer ID."

        Assert-True `
            ($response.Data.isArchived -eq $false) `
            "Client controlled archive state."

        Assert-True `
            (([DateTime]$response.Data.createdAt).Year -ne 2000) `
            "Client controlled creation timestamp."

        $script:customer = $response.Data
    }

    Test-Case "SEC-15 Sales cannot archive customer" {
        $response = Invoke-Api PATCH `
            "/api/customers/$($customer.id)/archive" `
            $sales

        Assert-Status $response 403

        $current = Invoke-Api GET `
            "/api/customers/$($customer.id)" `
            $admin

        Assert-Status $current 200

        Assert-True `
            ($current.Data.isArchived -eq $false) `
            "Forbidden archive modified customer."
    }

    Test-Case "SEC-16 SQL-like search remains data" {
        $input = [Uri]::EscapeDataString(
            "' OR 1=1 --"
        )

        $response = Invoke-Api GET `
            "/api/customers?search=$input" `
            $sales

        Assert-Status $response 200

        Assert-True `
            ($response.Data.totalCount -eq 0) `
            "Unexpected search result."

        Assert-True `
            ((Invoke-Sql 'SELECT COUNT(*) FROM "Customers";') -eq "1") `
            "Unexpected customer count."
    }

    Test-Case "SEC-17 Invalid customer input is safe" {
        $body = $customerBody.Clone()
        $body.name = " "
        $body.email = "invalid-email"

        $response = Invoke-Api POST "/api/customers" `
            $sales $body

        Assert-Status $response 400
        Assert-SafeError $response
    }

    Test-Case "SEC-18 Account responses exclude sensitive fields" {
        $response = Invoke-Api GET "/api/users" $admin

        Assert-Status $response 200
        Assert-NoSensitiveFields $response.Data

        $me = Invoke-Api GET "/api/auth/me" $admin

        Assert-Status $me 200
        Assert-NoSensitiveFields $me.Data
    }

    # Customer concurrency

    Test-Case "SEC-19 Concurrent customer updates" {
        $current = Invoke-Api GET `
            "/api/customers/$($customer.id)" `
            $admin

        Assert-Status $current 200

        Assert-True `
            (-not [string]::IsNullOrWhiteSpace($current.ETag)) `
            "Customer ETag missing."

        $bodyA = $customerBody.Clone()
        $bodyB = $customerBody.Clone()

        $bodyA.phone = "111111"
        $bodyB.phone = "222222"

        $requestA = New-Request PUT `
            "/api/customers/$($customer.id)" `
            $admin $bodyA $current.ETag

        $requestB = New-Request PUT `
            "/api/customers/$($customer.id)" `
            $sales $bodyB $current.ETag

        $results = Invoke-ConcurrentPair `
            $requestA $requestB $admin $sales

        Assert-ConcurrentConflict $results

        $winner = @(
            $results |
                Where-Object { $_.Status -eq 200 }
        )[0]

        $stored = Invoke-Api GET `
            "/api/customers/$($customer.id)" `
            $admin

        Assert-Status $stored 200

        Assert-True `
            ($stored.Data.phone -eq $winner.Data.phone) `
            "Persisted customer differs from winning update."
    }

    # Quotation security

    $quotationBody = @{
        customerId = $customer.id
        items = @(
            @{
                description = "Security test item"
                quantity    = 2
                unitPrice   = 150
            }
        )
    }

    Test-Case "SEC-20 Quotation creation requires CSRF" {
        $response = Invoke-Api POST "/api/quotations" `
            $sales $quotationBody -NoCsrf

        Assert-Status $response 400

        Assert-True `
            ((Invoke-Sql 'SELECT COUNT(*) FROM "Quotations";') -eq "0") `
            "Rejected quotation request modified database."
    }

    Test-Case "SEC-21 Quotation mass assignment protection" {
        $body = $quotationBody.Clone()

        $forcedId = [Guid]::NewGuid().ToString()

        $body.id = $forcedId
        $body.status = "Accepted"
        $body.totalAmount = 1
        $body.reference = "FORCED-REFERENCE"

        $response = Invoke-Api POST "/api/quotations" `
            $sales $body

        Assert-Status $response 201

        Assert-True `
            ($response.Data.id -ne $forcedId) `
            "Client controlled quotation ID."

        Assert-True `
            ($response.Data.status -eq "Draft") `
            "Client controlled initial quotation status."

        $script:quotation = $response.Data
    }

    Test-Case "SEC-22 Quotation list disables caching" {
        $response = Invoke-Api GET "/api/quotations" $sales

        Assert-Status $response 200

        Assert-True `
            $response.NoStore `
            "Quotation list lacks no-store."
    }

    Test-Case "SEC-23 Quotation detail disables caching" {
        $response = Invoke-Api GET `
            "/api/quotations/$($quotation.id)" `
            $sales

        Assert-Status $response 200

        Assert-True `
            $response.NoStore `
            "Quotation detail lacks no-store."

        Assert-True `
            (-not [string]::IsNullOrWhiteSpace($response.ETag)) `
            "Quotation ETag is missing."
    }

    Test-Case "SEC-24 Quotation update requires If-Match" {
        $response = Invoke-Api PUT `
            "/api/quotations/$($quotation.id)" `
            $sales $quotationBody

        Assert-Status $response 428
    }

    Test-Case "SEC-25 Invalid quotation ETag rejected" {
        $response = Invoke-Api PUT `
            "/api/quotations/$($quotation.id)" `
            $sales $quotationBody "invalid-etag"

        Assert-Status $response 400
        Assert-SafeError $response
    }

    Test-Case "SEC-26 Concurrent quotation updates" {
        $current = Invoke-Api GET `
            "/api/quotations/$($quotation.id)" `
            $admin

        Assert-Status $current 200

        $bodyA = @{
            customerId = $customer.id
            items = @(
                @{
                    description = "Concurrent item A"
                    quantity = 2
                    unitPrice = 200
                }
            )
        }

        $bodyB = @{
            customerId = $customer.id
            items = @(
                @{
                    description = "Concurrent item B"
                    quantity = 3
                    unitPrice = 250
                }
            )
        }

        $requestA = New-Request PUT `
            "/api/quotations/$($quotation.id)" `
            $admin $bodyA $current.ETag

        $requestB = New-Request PUT `
            "/api/quotations/$($quotation.id)" `
            $sales $bodyB $current.ETag

        $results = Invoke-ConcurrentPair `
            $requestA $requestB $admin $sales

        Assert-ConcurrentConflict $results

        $stored = Invoke-Api GET `
            "/api/quotations/$($quotation.id)" `
            $admin

        Assert-Status $stored 200

        Assert-True `
            ($stored.ETag -ne $current.ETag) `
            "Quotation version was not changed."
    }

    Test-Case "SEC-27 Archived customer rejects new quotation" {
        $response = Invoke-Api PATCH `
            "/api/customers/$($customer.id)/archive" `
            $admin

        Assert-Status $response 204

        $response = Invoke-Api POST "/api/quotations" `
            $sales $quotationBody

        Assert-Status $response 409

        Assert-True `
            ((Invoke-Sql 'SELECT COUNT(*) FROM "Quotations";') -eq "1") `
            "Rejected quotation was persisted."
    }

    Test-Case "SEC-28 Archived customer blocks sending draft" {
        $current = Invoke-Api GET `
            "/api/quotations/$($quotation.id)" `
            $sales

        Assert-Status $current 200

        $response = Invoke-Api PATCH `
            "/api/quotations/$($quotation.id)/status" `
            $sales @{
                status = "Sent"
            } $current.ETag

        Assert-Status $response 409

        $stored = Invoke-Api GET `
            "/api/quotations/$($quotation.id)" `
            $sales

        Assert-Status $stored 200

        Assert-True `
            ($stored.Data.status -eq "Draft") `
            "Rejected status transition changed quotation."
    }

    Test-Case "SEC-29 Logout invalidates another session" {
        $otherSession = Login-Account "mert@example.com"

        $response = Invoke-Api POST "/api/auth/logout" `
            $otherSession

        Assert-Status $response 204

        Assert-Status `
            (Invoke-Api GET "/api/auth/me" $sales) `
            401

        Assert-Status `
            (Invoke-Api GET "/api/customers" $sales) `
            401

        $script:sales = Login-Account "mert@example.com"
    }

    Test-Case "SEC-30 Persistence after API restart" {
        Stop-TestApi
        Start-TestApi

        $script:admin = Login-Account "selin@example.com"

        $storedCustomer = Invoke-Api GET `
            "/api/customers/$($customer.id)" `
            $admin

        Assert-Status $storedCustomer 200

        Assert-True `
            ($storedCustomer.Data.isArchived -eq $true) `
            "Customer archive state was not persisted."

        $storedQuotation = Invoke-Api GET `
            "/api/quotations/$($quotation.id)" `
            $admin

        Assert-Status $storedQuotation 200

        Assert-True `
            ($storedQuotation.Data.status -eq "Draft") `
            "Quotation state was not persisted."

        Assert-True `
            $storedQuotation.NoStore `
            "Quotation cache policy missing after restart."
    }

    Write-Host "`nSecurity verification completed." `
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
                & docker rm -f -v $containerName |
                    Out-Null

                if ($LASTEXITCODE -ne 0) {
                    Write-Warning `
                        "Could not remove isolated container."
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

if ($failed -gt 0 -or $passed -ne 30) {
    throw "Security verification failed."
}
