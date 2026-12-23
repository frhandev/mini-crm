
param(
    [switch]$ConfirmDevelopmentAccounts
)

$ErrorActionPreference = "Stop"

if (-not $ConfirmDevelopmentAccounts) {
    throw "This test temporarily locks the development Sales account. Use -ConfirmDevelopmentAccounts to proceed."
}

$BaseUrl = "https://localhost:7080"
$script:Passed = 0

function Assert-Status {
    param(
        [string]$Name,
        [int]$Actual,
        [int]$Expected
    )

    if ($Actual -ne $Expected) {
        throw "$Name failed: expected $Expected, got $Actual"
    }

    $script:Passed++

    Write-Host "PASS: $Name ($Actual)" `
        -ForegroundColor Green
}

function Assert-Condition {
    param(
        [string]$Name,
        [bool]$Condition
    )

    if (-not $Condition) {
        throw "$Name failed"
    }

    $script:Passed++

    Write-Host "PASS: $Name" `
        -ForegroundColor Green
}

function New-TestSession {
    return New-Object `
        Microsoft.PowerShell.Commands.WebRequestSession
}

function Read-Secret {
    param([string]$Prompt)

    $secure = Read-Host $Prompt -AsSecureString

    return [System.Net.NetworkCredential]::new(
        "",
        $secure
    ).Password
}

function Send-Request {
    param(
        [string]$Path,

        [string]$Method = "GET",

        [Microsoft.PowerShell.Commands.WebRequestSession]
        $Session,

        [hashtable]$Payload,

        [string]$Csrf
    )

    $request = @{
        Uri                = "$BaseUrl$Path"
        Method             = $Method
        UseBasicParsing    = $true
        WebSession         = $Session
        ErrorAction        = "Stop"
        MaximumRedirection = 0
        TimeoutSec         = 30
    }

    if ($null -ne $Payload) {
        $request.ContentType = "application/json"

        $request.Body = $Payload |
            ConvertTo-Json -Compress
    }

    if ($Csrf) {
        $request.Headers = @{
            "X-CSRF-TOKEN" = $Csrf
        }
    }

    try {
        $response = Invoke-WebRequest @request

        return [pscustomobject]@{
            Status = [int]$response.StatusCode
            Body = $response.Content

            SetCookie = (
                $response.Headers["Set-Cookie"] -join ", "
            )
        }
    }
    catch {
        if ($null -eq $_.Exception.Response) {
            throw
        }

        return [pscustomobject]@{
            Status = [int]$_.Exception.Response.StatusCode
            Body = $null
            SetCookie = $null
        }
    }
}

function Get-Csrf {
    param($Session)

    $response = Send-Request `
        -Path "/api/auth/csrf" `
        -Session $Session

    if ($response.Status -ne 200) {
        throw "CSRF token request failed."
    }

    $token = ($response.Body | ConvertFrom-Json).token

    if ([string]::IsNullOrWhiteSpace($token)) {
        throw "CSRF token is missing."
    }

    return $token
}

function Login {
    param(
        $Session,
        [string]$Email,
        [string]$Password
    )

    $token = Get-Csrf $Session

    return Send-Request `
        -Path "/api/auth/login" `
        -Method POST `
        -Session $Session `
        -Payload @{
            email = $Email
            password = $Password
        } `
        -Csrf $token
}

$adminPassword = Read-Secret "Admin password"
$salesPassword = Read-Secret "Sales password"
$inactivePassword = Read-Secret "Inactive password"

$anonymous = New-TestSession
$admin = New-TestSession
$sales = New-TestSession
$inactive = New-TestSession
$secondAdmin = New-TestSession

$wrongPassword = "Invalid-" + [Guid]::NewGuid().ToString() + "!Aa1"

try {
    # AUTH-01

    $r = Send-Request `
        -Path "/api/health" `
        -Session $anonymous

    Assert-Status "AUTH-01 Health" $r.Status 200

    # AUTH-02

    $r = Send-Request `
        -Path "/api/auth/me" `
        -Session $anonymous

    Assert-Status "AUTH-02 Anonymous me" $r.Status 401

    # AUTH-03

    $r = Send-Request `
        -Path "/api/auth/login" `
        -Method POST `
        -Session $anonymous `
        -Payload @{
            email = "selin@example.com"
            password = $adminPassword
        }

    Assert-Status "AUTH-03 Missing CSRF" $r.Status 400

    # AUTH-04

    $r = Login $anonymous `
        "unknown@example.com" `
        $wrongPassword

    Assert-Status "AUTH-04 Unknown account" $r.Status 401

    # AUTH-05

    $r = Login $inactive `
        "ayca@example.com" `
        $inactivePassword

    Assert-Status "AUTH-05 Inactive account" $r.Status 401

    # AUTH-06

    $r = Login $admin `
        "selin@example.com" `
        $adminPassword

    Assert-Status "AUTH-06 Admin login" $r.Status 200

    $adminUser = $r.Body | ConvertFrom-Json

    if ($adminUser.admin -ne $true) {
        throw "Incorrect Admin role."
    }

    $authenticationCookie = $r.SetCookie

    # AUTH-07

    $r = Send-Request `
        -Path "/api/auth/me" `
        -Session $admin

    Assert-Status "AUTH-07 Admin me" $r.Status 200

    # AUTH-08

    $r = Send-Request `
        -Path "/api/auth/admin-check" `
        -Session $admin

    Assert-Status "AUTH-08 Admin permission" $r.Status 200

    # AUTH-09

    $r = Login $sales `
        "mert@example.com" `
        $salesPassword

    Assert-Status "AUTH-09 Sales login" $r.Status 200

    $salesUser = $r.Body | ConvertFrom-Json

    if ($salesUser.admin -ne $false) {
        throw "Incorrect Sales role."
    }

    # AUTH-10

    $r = Send-Request `
        -Path "/api/auth/admin-check" `
        -Session $sales

    Assert-Status "AUTH-10 Sales forbidden" $r.Status 403

    # AUTH-11

    $r = Send-Request `
        -Path "/api/auth/logout" `
        -Method POST `
        -Session $admin

    Assert-Status "AUTH-11 Logout without CSRF" $r.Status 400

    # AUTH-12

    $r = Login $secondAdmin `
        "selin@example.com" `
        $adminPassword

    Assert-Status "AUTH-12 Second session" $r.Status 200

    # AUTH-13

    $r = Send-Request `
        -Path "/api/auth/logout" `
        -Method POST `
        -Session $admin `
        -Csrf (Get-Csrf $admin)

    Assert-Status "AUTH-13 Logout" $r.Status 204

    # AUTH-14

    $r = Send-Request `
        -Path "/api/auth/me" `
        -Session $admin

    Assert-Status "AUTH-14 Logged-out session" $r.Status 401

    # AUTH-15

    $r = Send-Request `
        -Path "/api/auth/me" `
        -Session $secondAdmin

    Assert-Status "AUTH-15 Revoked session" $r.Status 401

    # AUTH-16

    $r = Send-Request `
        -Path "/api/auth/logout" `
        -Method POST `
        -Session $sales `
        -Csrf (Get-Csrf $sales)

    Assert-Status "AUTH-16 Sales logout" $r.Status 204

    # AUTH-17: Wrong password

    $wrongSession = New-TestSession

    $r = Login $wrongSession `
        "mert@example.com" `
        $wrongPassword

    Assert-Status "AUTH-17 Wrong password" $r.Status 401

    # AUTH-18: Invalid CSRF token

    $invalidSession = New-TestSession

    $null = Get-Csrf $invalidSession

    $r = Send-Request `
        -Path "/api/auth/login" `
        -Method POST `
        -Session $invalidSession `
        -Payload @{
            email = "selin@example.com"
            password = $adminPassword
        } `
        -Csrf "invalid-csrf-token"

    Assert-Status "AUTH-18 Invalid CSRF" $r.Status 400

    # AUTH-19: CSRF token from another session

    $sessionA = New-TestSession
    $sessionB = New-TestSession

    $tokenA = Get-Csrf $sessionA

    $null = Get-Csrf $sessionB

    $r = Send-Request `
        -Path "/api/auth/login" `
        -Method POST `
        -Session $sessionB `
        -Payload @{
            email = "selin@example.com"
            password = $adminPassword
        } `
        -Csrf $tokenA

    Assert-Status "AUTH-19 Foreign CSRF" $r.Status 400

    # AUTH-20: Account lockout
    # First reset the failed-attempt count with a valid login.

    $lockoutSession = New-TestSession

    $r = Login $lockoutSession `
        "mert@example.com" `
        $salesPassword

    if ($r.Status -ne 200) {
        throw "Lockout test requires an initially unlocked Sales account."
    }

    $r = Send-Request `
        -Path "/api/auth/logout" `
        -Method POST `
        -Session $lockoutSession `
        -Csrf (Get-Csrf $lockoutSession)

    if ($r.Status -ne 204) {
        throw "Lockout preparation failed."
    }

    $lockoutSession = New-TestSession

    for ($i = 1; $i -le 5; $i++) {
        $r = Login $lockoutSession `
            "mert@example.com" `
            $wrongPassword

        if ($r.Status -ne 401) {
            throw "Unexpected lockout test response: $($r.Status)"
        }
    }

    $r = Login $lockoutSession `
        "mert@example.com" `
        $salesPassword

    Assert-Status "AUTH-20 Account lockout" $r.Status 401

    # AUTH-21: Rate limiting
    # Wait until previous login requests leave the fixed window.

    Write-Host "Waiting 65 seconds before rate-limit test..." `
        -ForegroundColor Cyan

    Start-Sleep -Seconds 65

    $rateSession = New-TestSession
    $rateToken = Get-Csrf $rateSession

    $rateLimited = $false
    $rejectedAttempts = 0

    for ($i = 1; $i -le 41; $i++) {

        $r = Send-Request `
            -Path "/api/auth/login" `
            -Method POST `
            -Session $rateSession `
            -Payload @{
                email = "rate-test@example.invalid"
                password = $wrongPassword
            } `
            -Csrf $rateToken

        if ($r.Status -eq 429) {
            $rateLimited = $true
            break
        }

        if ($r.Status -ne 401) {
            throw "Unexpected rate-limit response: $($r.Status)"
        }

        $rejectedAttempts++
    }

    Assert-Condition `
        "AUTH-21 Rate limiting" `
        ($rateLimited -and $rejectedAttempts -ge 20)

    # AUTH-22: Authentication cookie attributes

    $cookieMatch = [regex]::Match(
        [string]$authenticationCookie,
        '(?im)(?:^|,\s*|\r?\n)__Host-MiniCrm\.Session=[^,\r\n]*'
    )

    $sessionCookie = $cookieMatch.Value

    $cookieValid =
        $cookieMatch.Success -and
        ($sessionCookie -match '(?i);\s*secure(?:;|$)') -and
        ($sessionCookie -match '(?i);\s*httponly(?:;|$)') -and
        ($sessionCookie -match '(?i);\s*samesite=strict(?:;|$)') -and
        ($sessionCookie -match '(?i);\s*path=/(?:;|$)') -and
        ($sessionCookie -notmatch '(?i);\s*domain=')

    Assert-Condition `
        "AUTH-22 Secure authentication cookie" `
        $cookieValid

    Write-Host ""
    Write-Host "Authentication: $script:Passed/22 passed." `
        -ForegroundColor Green

    Write-Host "The development Sales account may remain locked for 15 minutes." `
        -ForegroundColor Yellow

    Write-Host "Allow the rate-limit window to reset before additional login tests." `
        -ForegroundColor Yellow
}
finally {
    Remove-Variable `
        adminPassword, `
        salesPassword, `
        inactivePassword, `
        wrongPassword, `
        authenticationCookie, `
        sessionCookie, `
        cookieMatch `
        -ErrorAction SilentlyContinue
}
