$ErrorActionPreference = "Stop"

$root = "https://localhost:7080/api"

$customers = "/customers"

$script:passed = 0


function Invoke-CrmCheck {
    param(
        $session,
        $method,
        $path,
        $status,
        $body = $null,
        $headers = @{}
    )

    $options = @{
        Uri                = "$root$path"
        Method             = $method
        WebSession         = $session
        Headers            = $headers
        UseBasicParsing    = $true
        MaximumRedirection = 0
        TimeoutSec         = 30
    }

    if ($null -ne $body) {
        $options.ContentType = "application/json; charset=utf-8"

        $json = $body | ConvertTo-Json -Compress

        $options.Body = [Text.Encoding]::UTF8.GetBytes($json)
    }

    $response = $null

    try {
        $response = Invoke-WebRequest @options

        $actual = [int]$response.StatusCode
    }
    catch {
        if ($null -eq $_.Exception.Response) {
            throw
        }

        $actual = [int]$_.Exception.Response.StatusCode
    }

    if ($actual -ne $status) {
        throw "$method $path expected $status, got $actual"
    }

    $script:passed++

    Write-Host "PASS $method $path $status" `
        -ForegroundColor Green

    return $response
}


function Get-CrmHeaders {
    param($session)

    $r = Invoke-CrmCheck `
        $session GET "/auth/csrf" 200

    return @{
        "X-CSRF-TOKEN" = ($r.Content | ConvertFrom-Json).token
    }
}


function Connect-CrmTest {
    param(
        $session,
        $email
    )

    $secret = Read-Host `
        "Password for $email" `
        -AsSecureString

    $login = @{
        email = $email
        password = [Net.NetworkCredential]::new(
            "",
            $secret
        ).Password
    }

    $null = Invoke-CrmCheck `
        $session POST "/auth/login" 200 `
        $login (Get-CrmHeaders $session)

    return Get-CrmHeaders $session
}


# Separate sessions for both roles.

$sales = New-Object `
    Microsoft.PowerShell.Commands.WebRequestSession

$admin = New-Object `
    Microsoft.PowerShell.Commands.WebRequestSession


# Anonymous access must fail.

$null = Invoke-CrmCheck `
    $sales GET $customers 401


# Authenticate both development users.

$sh = Connect-CrmTest `
    $sales "mert@example.com"

$ah = Connect-CrmTest `
    $admin "selin@example.com"


# Generate unique test data.

$key = [guid]::NewGuid().ToString("N")

$name = "I$([char]0x015E)IK-$key"

$data = @{
    name        = " $name "
    companyName = " Test "
    email       = "$key@example.com"
    phone       = " 123 "
    isArchived  = $true
    id          = [guid]::Empty.ToString()
}


# POST without CSRF must fail.

$null = Invoke-CrmCheck `
    $sales POST $customers 400 $data


# Invalid inputs must fail.

foreach ($bad in @(
    @{ name = " " },
    @{ phone = ("1" * 31) },
    @{ email = "a@b" }
)) {
    $copy = $data.Clone()

    foreach ($field in $bad.Keys) {
        $copy[$field] = $bad[$field]
    }

    $null = Invoke-CrmCheck `
        $sales POST $customers 400 $copy $sh
}


# Invalid and missing identifiers.

$null = Invoke-CrmCheck `
    $sales GET "/customers/bad-id" 400

$null = Invoke-CrmCheck `
    $sales GET "/customers/$([guid]::NewGuid())" 404


# Invalid query parameters.

$null = Invoke-CrmCheck `
    $sales GET "/customers?pageSize=101" 400

$null = Invoke-CrmCheck `
    $sales GET "/customers?sortOrder=bad" 400


# Create customer.

$r = Invoke-CrmCheck `
    $sales POST $customers 201 $data $sh

$c = $r.Content | ConvertFrom-Json

$path = "/customers/$($c.id)"

if (
    !$c.id -or
    $c.id -eq $data.id -or
    $c.isArchived -or
    !$c.createdAt -or
    $c.name -cne $name -or
    $c.companyName -cne "Test" -or
    $c.phone -ne "123" -or
    ($r.Headers["Location"] -join "") -notlike "*/api$path"
) {
    throw "Create failed"
}


# Turkish case-insensitive search.

$term = [uri]::EscapeDataString(
    $name.ToLower([cultureinfo]"tr-TR")
)

$list = "/customers?search=$term&isArchived=false&pageSize=1&sortOrder=oldest"

$r = Invoke-CrmCheck `
    $sales GET $list 200

$page = $r.Content | ConvertFrom-Json

if (
    $page.totalCount -ne 1 -or
    $page.items[0].id -ne $c.id
) {
    throw "Search failed"
}


# Large page number must return an empty page.

$r = Invoke-CrmCheck `
    $sales GET "$list&page=2147483647" 200

$page = $r.Content | ConvertFrom-Json

if (
    $page.items.Count -ne 0 -or
    $page.totalPages -ne 1
) {
    throw "Paging failed"
}


# Read customer details and obtain ETag.

$r = Invoke-CrmCheck `
    $sales GET $path 200

$data.phone = "456"


# Missing If-Match.

$null = Invoke-CrmCheck `
    $sales PUT $path 428 $data $sh


# Successful update.

$edit = $sh.Clone()

$edit["If-Match"] = $r.Headers["ETag"] -join ""

$null = Invoke-CrmCheck `
    $sales PUT $path 200 $data $edit


# Reusing a stale ETag must fail.

$data.phone = "789"

$null = Invoke-CrmCheck `
    $sales PUT $path 412 $data $edit


# Sales cannot archive.

$null = Invoke-CrmCheck `
    $sales PATCH "$path/archive" 403 $null $sh


# Admin archive without CSRF must fail.

$null = Invoke-CrmCheck `
    $admin PATCH "$path/archive" 400


# Admin archive succeeds.

$null = Invoke-CrmCheck `
    $admin PATCH "$path/archive" 204 $null $ah


# Repeated archive remains successful.

$null = Invoke-CrmCheck `
    $admin PATCH "$path/archive" 204 $null $ah


# Verify persistence and immutable fields.

$r = Invoke-CrmCheck `
    $sales GET $path 200

$after = $r.Content | ConvertFrom-Json

if (
    !$after.isArchived -or
    $after.phone -ne "456" -or
    $after.createdAt -ne $c.createdAt
) {
    throw "Archive or concurrency failed"
}


# Archived customer must disappear from active results.

$r = Invoke-CrmCheck `
    $sales GET $list 200

if (($r.Content | ConvertFrom-Json).totalCount -ne 0) {
    throw "Filter failed"
}


Write-Host ""
Write-Host "$script:passed HTTP checks and body assertions passed" `
    -ForegroundColor Green