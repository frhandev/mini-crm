param(
    [string]$BaseUrl = "https://localhost:7080"
)

$ErrorActionPreference = "Stop"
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

function New-Session {
    return New-Object `
        Microsoft.PowerShell.Commands.WebRequestSession
}

function Read-Secret {
    param([string]$Prompt)

    return [System.Net.NetworkCredential]::new(
        "",
        (Read-Host $Prompt -AsSecureString)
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
        Uri             = "$BaseUrl$Path"
        Method          = $Method
        UseBasicParsing = $true
        WebSession      = $Session
        ErrorAction     = "Stop"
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
            Body   = $response.Content
        }
    }
    catch {
        if ($null -eq $_.Exception.Response) {
            throw
        }

        return [pscustomobject]@{
            Status = [int]$_.Exception.Response.StatusCode
            Body   = $null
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
            email    = $Email
            password = $Password
        } `
        -Csrf $token
}

$adminPassword = Read-Secret "Admin password"
$salesPassword = Read-Secret "Sales password"
$inactivePassword = Read-Secret "Inactive password"

$anonymous = New-Session
$admin = New-Session
$sales = New-Session
$inactive = New-Session
$secondAdmin = New-Session

try {
    $r = Send-Request `
        -Path "/api/health" `
        -Session $anonymous

    Assert-Status "AUTH-01 Health" $r.Status 200

    $r = Send-Request `
        -Path "/api/auth/me" `
        -Session $anonymous

    Assert-Status "AUTH-02 Anonymous me" $r.Status 401

    $r = Send-Request `
        -Path "/api/auth/login" `
        -Method POST `
        -Session $anonymous `
        -Payload @{
            email    = "selin@example.com"
            password = $adminPassword
        }

    Assert-Status "AUTH-03 Missing CSRF" $r.Status 400

    $r = Login $anonymous `
        "unknown@example.com" `
        "Invalid-password-123!"

    Assert-Status "AUTH-04 Unknown account" $r.Status 401

    $r = Login $inactive `
        "ayca@example.com" `
        $inactivePassword

    Assert-Status "AUTH-05 Inactive account" $r.Status 401

    $r = Login $admin `
        "selin@example.com" `
        $adminPassword

    Assert-Status "AUTH-06 Admin login" $r.Status 200

    $adminUser = $r.Body | ConvertFrom-Json

    if ($adminUser.admin -ne $true) {
        throw "Incorrect Admin role."
    }

    $r = Send-Request `
        -Path "/api/auth/me" `
        -Session $admin

    Assert-Status "AUTH-07 Admin me" $r.Status 200

    $r = Send-Request `
        -Path "/api/auth/admin-check" `
        -Session $admin

    Assert-Status "AUTH-08 Admin permission" $r.Status 200

    $r = Login $sales `
        "mert@example.com" `
        $salesPassword

    Assert-Status "AUTH-09 Sales login" $r.Status 200

    $salesUser = $r.Body | ConvertFrom-Json

    if ($salesUser.admin -ne $false) {
        throw "Incorrect Sales role."
    }

    $r = Send-Request `
        -Path "/api/auth/admin-check" `
        -Session $sales

    Assert-Status "AUTH-10 Sales forbidden" $r.Status 403

    $r = Send-Request `
        -Path "/api/auth/logout" `
        -Method POST `
        -Session $admin

    Assert-Status "AUTH-11 Logout without CSRF" $r.Status 400

    $r = Login $secondAdmin `
        "selin@example.com" `
        $adminPassword

    Assert-Status "AUTH-12 Second session" $r.Status 200

    $token = Get-Csrf $admin

    $r = Send-Request `
        -Path "/api/auth/logout" `
        -Method POST `
        -Session $admin `
        -Csrf $token

    Assert-Status "AUTH-13 Logout" $r.Status 204

    $r = Send-Request `
        -Path "/api/auth/me" `
        -Session $admin

    Assert-Status "AUTH-14 Logged-out session" $r.Status 401

    $r = Send-Request `
        -Path "/api/auth/me" `
        -Session $secondAdmin

    Assert-Status "AUTH-15 Revoked session" $r.Status 401

    $token = Get-Csrf $sales

    $r = Send-Request `
        -Path "/api/auth/logout" `
        -Method POST `
        -Session $sales `
        -Csrf $token

    Assert-Status "AUTH-16 Sales logout" $r.Status 204

    Write-Host ""
    Write-Host "Authentication: $script:Passed/16 passed." `
        -ForegroundColor Green
}
finally {
    Remove-Variable adminPassword, `
        salesPassword, `
        inactivePassword `
        -ErrorAction SilentlyContinue
}