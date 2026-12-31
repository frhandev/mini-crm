
#Requires -Version 5.1

param(
    [Parameter(Mandatory = $true)]
    [switch]$ConfirmIsolatedDatabase
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not $ConfirmIsolatedDatabase) {
    throw "Explicit isolated database confirmation is required."
}

$root = (Resolve-Path (
    Join-Path $PSScriptRoot "..\.."
)).Path

$runId = [Guid]::NewGuid().ToString("N")
$project = "mini-crm-deploy-test-$runId"

$baseUrl = "https://localhost:18443"

$adminEmail = "deployment-admin@example.com"
$adminPassword = "Test!Aa9-$runId"

$testEmail = "deployment-sales@example.com"
$testPassword = "Sales!Aa9-$runId"

$databasePassword = [Guid]::NewGuid().ToString("N")

$passed = 0
$started = $false

$environmentNames = @(
    "POSTGRES_PASSWORD",
    "Bootstrap__AdminName",
    "Bootstrap__AdminEmail",
    "Bootstrap__AdminPassword"
)

$savedEnvironment = @{}

foreach ($name in $environmentNames) {
    $savedEnvironment[$name] =
        [Environment]::GetEnvironmentVariable(
            $name,
            "Process"
        )
}

$composeArguments = @(
    "compose",
    "--project-name", $project,
    "--project-directory", $root,
    "--env-file", (Join-Path $root ".env.production"),
    "-f", (Join-Path $root "docker-compose.prod.yml"),
    "-f", (Join-Path $root "backend/tests/docker-compose.test.yml")
)

function Invoke-Compose {
    param([string[]]$Command)

    & docker @composeArguments @Command

    if ($LASTEXITCODE -ne 0) {
        throw "Docker Compose command failed."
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

function Pass {
    param([string]$Name)

    $script:passed++

    Write-Host "[PASS] $Name" -ForegroundColor Green
}

function Wait-Application {
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        try {
            $response = Invoke-WebRequest `
                -Uri "$baseUrl/api/health" `
                -UseBasicParsing `
                -TimeoutSec 3

            if ($response.StatusCode -eq 200) {
                return
            }
        }
        catch {
            Start-Sleep -Seconds 1
        }
    }

    throw "Production application did not become ready."
}

function Invoke-Api {
    param(
        [string]$Path,
        [string]$Method = "GET",
        [object]$Body = $null,
        [hashtable]$Headers = @{}
    )

    $arguments = @{
        Uri = "$baseUrl$Path"
        Method = $Method
        WebSession = $script:session
        Headers = $Headers
        UseBasicParsing = $true
        TimeoutSec = 15
    }

    if ($null -ne $Body) {
        $arguments.ContentType = "application/json"
        $arguments.Body = (
            $Body | ConvertTo-Json -Depth 10 -Compress
        )
    }

    try {
        $response = Invoke-WebRequest @arguments

        $data = $null

        if (
            $response.Content -and
            $response.Headers["Content-Type"] -like "*json*"
        ) {
            $data = $response.Content | ConvertFrom-Json
        }

        return @{
            Status = [int]$response.StatusCode
            Data = $data
            Headers = $response.Headers
        }
    }
    catch {
        if ($null -eq $_.Exception.Response) {
            throw
        }

        return @{
            Status = [int]$_.Exception.Response.StatusCode
            Data = $null
            Headers = @{}
        }
    }
}

function Get-CsrfToken {
    $response = Invoke-Api -Path "/api/auth/csrf"

    Assert-True `
        ($response.Status -eq 200) `
        "CSRF endpoint failed."

    Assert-True `
        (-not [string]::IsNullOrWhiteSpace(
            $response.Data.token
        )) `
        "CSRF token is missing."

    return $response.Data.token
}

function Login-Admin {
    $script:session = New-Object `
        Microsoft.PowerShell.Commands.WebRequestSession

    $token = Get-CsrfToken

    $response = Invoke-Api `
        -Path "/api/auth/login" `
        -Method "POST" `
        -Headers @{ "X-CSRF-TOKEN" = $token } `
        -Body @{
            email = $adminEmail
            password = $adminPassword
        }

    Assert-True `
        ($response.Status -eq 200) `
        "Administrator login failed."
}

try {
    Write-Host "`n=== 01 - Preflight ==="

    Assert-True `
        ($project -like "mini-crm-deploy-test-*") `
        "Unsafe Docker project name."

    Assert-True `
        (Test-Path (Join-Path $root ".env.production")) `
        "Production environment file is missing."

    Assert-True `
        (Test-Path (Join-Path $root "certs/mini-crm.pfx")) `
        "HTTPS certificate is missing."

    $listeners = @(
        Get-NetTCPConnection `
            -LocalPort 18443 `
            -State Listen `
            -ErrorAction SilentlyContinue
    )

    Assert-True `
        ($listeners.Count -eq 0) `
        "Test port 18443 is already in use."

    & docker image inspect mini-crm:1.0.0 `
        --format "{{.Id}}" | Out-Null

    Assert-True `
        ($LASTEXITCODE -eq 0) `
        "Build mini-crm:1.0.0 before running this test."

    $env:POSTGRES_PASSWORD = $databasePassword

    Invoke-Compose -Command @(
        "config", "--quiet"
    )

    Pass "DEP-01 - Isolated configuration"

    Write-Host "`n=== 02 - Initialize database ==="

    $started = $true

    Invoke-Compose -Command @(
        "up", "-d", "--wait", "db"
    )

    $database = (
        Invoke-Compose -Command @(
            "exec", "-T", "db",
            "psql", "-X",
            "-U", "mini_crm_test",
            "-d", "mini_crm_deployment_test",
            "-At", "-c", "SELECT current_database();"
        ) | Out-String
    ).Trim()

    Assert-True `
        ($database -eq "mini_crm_deployment_test") `
        "Unexpected database name."

    Pass "DEP-02 - Database isolation"

    $env:Bootstrap__AdminName = "Deployment Admin"
    $env:Bootstrap__AdminEmail = $adminEmail
    $env:Bootstrap__AdminPassword = $adminPassword

    Invoke-Compose -Command @(
        "run", "--rm", "--no-deps",
        "-e", "Bootstrap__AdminName",
        "-e", "Bootstrap__AdminEmail",
        "-e", "Bootstrap__AdminPassword",
        "app", "--initialize-database=true"
    )

    Remove-Item Env:Bootstrap__AdminName
    Remove-Item Env:Bootstrap__AdminEmail
    Remove-Item Env:Bootstrap__AdminPassword

    Invoke-Compose -Command @(
        "run", "--rm", "--no-deps",
        "app", "--initialize-database=true"
    )

    Pass "DEP-03 - Bootstrap and repeated initialization"

    Write-Host "`n=== 03 - Production startup ==="

    Invoke-Compose -Command @(
        "up", "-d", "--no-build", "app"
    )

    Wait-Application

    Pass "DEP-04 - Trusted HTTPS and application health"

    $uid = (
        Invoke-Compose -Command @(
            "exec", "-T", "app", "id", "-u"
        ) | Out-String
    ).Trim()

    Assert-True `
        ($uid -match "^[1-9][0-9]*$") `
        "Application must run as non-root."

    Pass "DEP-05 - Non-root application"

    $dbId = (
        Invoke-Compose -Command @(
            "ps", "-q", "db"
        ) | Out-String
    ).Trim()

    $publishedPorts = & docker port $dbId

    Assert-True `
        ($LASTEXITCODE -eq 0) `
        "Unable to inspect database ports."

    Assert-True `
        ([string]::IsNullOrWhiteSpace(
            ($publishedPorts | Out-String)
        )) `
        "Database port must not be published."

    Pass "DEP-06 - Private database port"

    Write-Host "`n=== 04 - Authentication ==="

    $script:session = New-Object `
        Microsoft.PowerShell.Commands.WebRequestSession

    $guest = Invoke-Api -Path "/api/auth/me"

    Assert-True `
        ($guest.Status -eq 401) `
        "Guest request was not rejected."

    Login-Admin

    $me = Invoke-Api -Path "/api/auth/me"

    Assert-True `
        ($me.Status -eq 200 -and
         $me.Data.admin -eq $true -and
         $me.Data.email -eq $adminEmail) `
        "Administrator identity verification failed."

    $adminId = $me.Data.id

    Pass "DEP-07 - Authentication and guest protection"

    $csrf = Get-CsrfToken

    $cookies = @(
        $script:session.Cookies.GetCookies(
            [Uri]$baseUrl
        )
    )

    foreach ($cookieName in @(
        "__Host-MiniCrm.Session",
        "__Host-MiniCrm.Antiforgery"
    )) {
        $cookie = @(
            $cookies | Where-Object {
                $_.Name -eq $cookieName
            }
        )

        Assert-True `
            ($cookie.Count -eq 1) `
            "Expected cookie was not found."

        Assert-True `
            ($cookie[0].Secure -and
             $cookie[0].HttpOnly -and
             $cookie[0].Path -eq "/") `
            "Cookie security attributes are invalid."
    }

    Pass "DEP-08 - Secure session and CSRF cookies"

    $headers = @{
        "X-CSRF-TOKEN" = $csrf
    }

    Write-Host "`n=== 05 - Create persistence fixtures ==="

    $customerBody = @{
        name = "Deployment Test Customer"
        companyName = "Deployment Test Company"
        email = "customer@example.com"
        phone = "05551234567"
    }

    $rejected = Invoke-Api `
        -Path "/api/customers" `
        -Method "POST" `
        -Body $customerBody

    Assert-True `
        ($rejected.Status -eq 400) `
        "Request without CSRF token was not rejected."

    Pass "DEP-09 - CSRF enforcement"

    $customer = Invoke-Api `
        -Path "/api/customers" `
        -Method "POST" `
        -Headers $headers `
        -Body $customerBody

    Assert-True `
        ($customer.Status -eq 201) `
        "Customer creation failed."

    $customerId = $customer.Data.id

    $quotation = Invoke-Api `
        -Path "/api/quotations" `
        -Method "POST" `
        -Headers $headers `
        -Body @{
            customerId = $customerId
            items = @(
                @{
                    description = "Deployment Test Service"
                    quantity = 3
                    unitPrice = 125.25
                }
            )
        }

    Assert-True `
        ($quotation.Status -eq 201) `
        "Quotation creation failed."

    Assert-True `
        ([decimal]$quotation.Data.totalAmount -eq 375.75) `
        "Quotation total is incorrect."

    $quotationId = $quotation.Data.id

    $user = Invoke-Api `
        -Path "/api/users" `
        -Method "POST" `
        -Headers $headers `
        -Body @{
            name = "Deployment Sales Employee"
            email = $testEmail
            password = $testPassword
            admin = $false
        }

    Assert-True `
        ($user.Status -eq 201) `
        "Employee creation failed."

    $userId = $user.Data.id

    $settings = Invoke-Api `
        -Path "/api/settings/company" `
        -Method "PUT" `
        -Headers $headers `
        -Body @{
            companyName = "Deployment Settings"
            contactEmail = "settings@example.com"
        }

    Assert-True `
        ($settings.Status -eq 200) `
        "Settings update failed."

    Pass "DEP-10 - Production data creation"

    Write-Host "`n=== 06 - Recreate application ==="

    $oldAppId = (
        Invoke-Compose -Command @(
            "ps", "-q", "app"
        ) | Out-String
    ).Trim()

    Invoke-Compose -Command @(
        "up", "-d",
        "--no-build",
        "--force-recreate",
        "--no-deps", "app"
    )

    Wait-Application

    $newAppId = (
        Invoke-Compose -Command @(
            "ps", "-q", "app"
        ) | Out-String
    ).Trim()

    Assert-True `
        ($oldAppId -ne $newAppId) `
        "Application container was not recreated."

    $me = Invoke-Api -Path "/api/auth/me"

    Assert-True `
        ($me.Status -eq 200 -and
         $me.Data.id -eq $adminId) `
        "Session was lost after application recreation."

    Pass "DEP-11 - Session persistence"

    Write-Host "`n=== 07 - Recreate database ==="

    Invoke-Compose -Command @(
        "stop", "app"
    )

    Invoke-Compose -Command @(
        "up", "-d", "--wait",
        "--force-recreate", "db"
    )

    $newDbId = (
        Invoke-Compose -Command @(
            "ps", "-q", "db"
        ) | Out-String
    ).Trim()

    Assert-True `
        ($dbId -ne $newDbId) `
        "Database container was not recreated."

    Invoke-Compose -Command @(
        "up", "-d", "--no-build", "app"
    )

    Wait-Application

    $me = Invoke-Api -Path "/api/auth/me"

    Assert-True `
        ($me.Status -eq 200 -and
         $me.Data.id -eq $adminId) `
        "Administrator account or session was lost."

    $customer = Invoke-Api `
        -Path "/api/customers/$customerId"

    Assert-True `
        ($customer.Status -eq 200 -and
         $customer.Data.companyName -eq
            "Deployment Test Company") `
        "Customer persistence failed."

    Pass "DEP-12 - Customer persistence"

    $quotation = Invoke-Api `
        -Path "/api/quotations/$quotationId"

    Assert-True `
        ($quotation.Status -eq 200 -and
         $quotation.Data.customerId -eq $customerId -and
         [decimal]$quotation.Data.totalAmount -eq 375.75) `
        "Quotation persistence failed."

    Pass "DEP-13 - Quotation persistence"

    $users = Invoke-Api -Path "/api/users"

    Assert-True `
        ($users.Status -eq 200) `
        "User list request failed."

    $employee = @(
        $users.Data | Where-Object {
            $_.id -eq $userId
        }
    )

    Assert-True `
        ($employee.Count -eq 1 -and
         $employee[0].email -eq $testEmail -and
         $employee[0].active -eq $true -and
         $employee[0].admin -eq $false) `
        "Employee persistence failed."

    $settings = Invoke-Api `
        -Path "/api/settings/company"

    Assert-True `
        ($settings.Status -eq 200 -and
         $settings.Data.companyName -eq
            "Deployment Settings" -and
         $settings.Data.contactEmail -eq
            "settings@example.com") `
        "Company settings persistence failed."

    Pass "DEP-14 - Account and settings persistence"

    
    Write-Host "`n=== 08 - Production restrictions ==="

    $previousErrorActionPreference = $ErrorActionPreference

    try {
        $ErrorActionPreference = "Continue"

        $output = & docker @composeArguments `
            run --rm --no-deps `
            app --seed-dev-users=true 2>&1

        $seedExitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previousErrorActionPreference
    }

    $outputText = $output | Out-String

    Assert-True `
        ($seedExitCode -ne 0) `
        "Production development seeding unexpectedly succeeded."

    Assert-True `
        ($outputText -match "Development account seeding is not allowed") `
        "Development seeding was not explicitly rejected."

    Pass "DEP-15 - Development seeding prohibited"

    Assert-True `
        ($passed -eq 15) `
        "Unexpected deployment test count."

    Write-Host "`n$passed/15 DEPLOYMENT TESTS PASSED" `
        -ForegroundColor Green
}
finally {
    Write-Host "`n=== Cleanup isolated environment ==="

    try {
        if (
            $started -and
            $project -like "mini-crm-deploy-test-*"
        ) {
            Invoke-Compose -Command @(
                "down", "--volumes", "--remove-orphans"
            )
        }
    }
    finally {
        foreach ($name in $environmentNames) {
            [Environment]::SetEnvironmentVariable(
                $name,
                $savedEnvironment[$name],
                "Process"
            )
        }

        Write-Host "Original environment restored."
    }
}
