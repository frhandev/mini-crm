[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory = $true)]
    [switch]$ConfirmDevelopmentDatabase,
    [switch]$VerifyAfterRestart
)

$ErrorActionPreference = "Stop"

$repository = Split-Path `
    (Split-Path $PSScriptRoot -Parent) `
    -Parent

$helpers = Join-Path `
    $PSScriptRoot "Test-QuotationReads.ps1"

if (-not $ConfirmDevelopmentDatabase) {
    throw "Development database confirmation required."
}

if (-not (Test-Path -LiteralPath $helpers)) {
    throw "Quotation test helpers were not found."
}

$branch = git -C $repository branch --show-current

if ($LASTEXITCODE -ne 0) {
    throw "Unable to determine Git branch."
}

if ($branch -notin @(
    "feature/quotation-backend",
    "feature/quotation-lifecycle",
    "main"
)) {
    throw "Unexpected Git branch: $branch"
}

$apiRoot = "https://localhost:7080/api"

if (-not $PSCmdlet.ShouldProcess(
    $apiRoot,
    "Create development customers and quotations, update drafts, change statuses and archive test customers"
)) {
    return
}

. $helpers -FunctionsOnly

if ($root -ne $apiRoot) {
    throw "Unexpected API address."
}

$script:passed = 0

$runId = [guid]::NewGuid().ToString("N").Substring(0, 10)

function Get-QuotationHeaders {
    param(
        $Session,
        [string]$ETag
    )

    $response = Invoke-QuotationCheck `
        $Session GET "/auth/csrf" 200

    $token = ($response.Content | ConvertFrom-Json).token

    if ([string]::IsNullOrWhiteSpace($token)) {
        throw "Missing CSRF token."
    }

    $headers = @{
        "X-CSRF-TOKEN" = $token
    }

    if (-not [string]::IsNullOrWhiteSpace($ETag)) {
        $headers["If-Match"] = $ETag
    }

    return $headers
}

function New-QuotationTestCustomer {
    param(
        $Session,
        [string]$Label
    )

    $body = @{
        name = "Quotation $Label $runId"
        companyName = "Mini CRM Test Company"
        email = "quotation-$Label-$runId@example.com"
        phone = "05550000000"
    }

    $headers = Get-QuotationHeaders $Session

    $response = Invoke-QuotationCheck `
        $Session POST "/customers" 201 `
        $body $headers

    $customer = $response.Content | ConvertFrom-Json

    Assert-QuotationResult "Active test customer $Label" `
        ($customer.isArchived -eq $false)

    if ([string]::IsNullOrWhiteSpace($customer.id)) {
        throw "Missing test customer ID."
    }

    return $customer.id
}

function New-QuotationHttpClient {
    param($Session)

    Add-Type -AssemblyName System.Net.Http

    $handler = [System.Net.Http.HttpClientHandler]::new()

    $handler.CookieContainer = $Session.Cookies
    $handler.UseCookies = $true
    $handler.AllowAutoRedirect = $false

    $client = [System.Net.Http.HttpClient]::new($handler)

    $client.Timeout = [TimeSpan]::FromSeconds(30)

    return $client
}

function New-QuotationHttpRequest {
    param(
        [string]$Method,
        [string]$Path,
        $Body,
        $Headers
    )

    $httpMethod = [System.Net.Http.HttpMethod]::new($Method)

    $request = [System.Net.Http.HttpRequestMessage]::new(
        $httpMethod,
        "$root$Path"
    )

    $json = $Body | ConvertTo-Json -Depth 8 -Compress

    $request.Content = [System.Net.Http.StringContent]::new(
        $json,
        [Text.Encoding]::UTF8,
        "application/json"
    )

    foreach ($key in $Headers.Keys) {
        $added = $request.Headers.TryAddWithoutValidation(
            [string]$key,
            [string]$Headers[$key]
        )

        if (-not $added) {
            $request.Dispose()
            throw "Unable to add request header: $key"
        }
    }

    return $request
}

function Invoke-QuotationPair {
    param(
        $ClientA,
        $ClientB,
        $RequestA,
        $RequestB
    )

    $responseA = $null
    $responseB = $null

    try {
        $taskA = $ClientA.SendAsync($RequestA)
        $taskB = $ClientB.SendAsync($RequestB)

        $tasks = [System.Threading.Tasks.Task[]]@(
            $taskA,
            $taskB
        )

        [System.Threading.Tasks.Task]::WaitAll($tasks)

        $responseA = $taskA.GetAwaiter().GetResult()
        $responseB = $taskB.GetAwaiter().GetResult()

        $contentA = $responseA.Content.ReadAsStringAsync().
            GetAwaiter().GetResult()

        $contentB = $responseB.Content.ReadAsStringAsync().
            GetAwaiter().GetResult()

        return [PSCustomObject]@{
            StatusA = [int]$responseA.StatusCode
            StatusB = [int]$responseB.StatusCode
            BodyA = $contentA
            BodyB = $contentB
        }
    }
    finally {
        if ($null -ne $responseA) {
            $responseA.Dispose()
        }

        if ($null -ne $responseB) {
            $responseB.Dispose()
        }

        $RequestA.Dispose()
        $RequestB.Dispose()
    }
}

$anonymous = New-Object `
    Microsoft.PowerShell.Commands.WebRequestSession

$sales = New-Object `
    Microsoft.PowerShell.Commands.WebRequestSession

$admin = New-Object `
    Microsoft.PowerShell.Commands.WebRequestSession

$path = "/quotations"

Write-Host "Test run: $runId" -ForegroundColor Cyan

# Authentication.

Connect-QuotationTest $sales "mert@example.com"
Connect-QuotationTest $admin "selin@example.com"

# Dedicated test customers.

$customerA = New-QuotationTestCustomer $sales "A"
$customerB = New-QuotationTestCustomer $admin "B"

$body = @{
    customerId = $customerA
    items = @(
        @{
            description = "Laptop"
            quantity = 2
            unitPrice = 15000
        }
        @{
            description = "Mouse"
            quantity = 1
            unitPrice = 500
        }
    )
    status = "Accepted"
    reference = "FORGED-REFERENCE"
    totalAmount = 1
    version = [guid]::NewGuid().ToString()
}

# Anonymous access.

$null = Invoke-QuotationCheck `
    $anonymous POST $path 401 $body

# Missing CSRF.

$null = Invoke-QuotationCheck `
    $sales POST $path 400 $body

# Invalid CSRF.

$null = Invoke-QuotationCheck `
    $sales POST $path 400 $body `
    @{ "X-CSRF-TOKEN" = "invalid" }

# Create draft.

$headers = Get-QuotationHeaders $sales

$created = Invoke-QuotationCheck `
    $sales POST $path 201 $body $headers

$quote = $created.Content | ConvertFrom-Json

$id = $quote.id
$etag = [string]$created.Headers["ETag"]

Assert-QuotationResult "Draft status" `
    ($quote.status -eq "Draft")

Assert-QuotationResult "Generated reference" `
    ($quote.reference -match '^QUO-\d{4}-\d{4,}$')

Assert-QuotationResult "Server calculated total" `
    ($quote.totalAmount -eq 30500)

Assert-QuotationResult "Two saved items" `
    ($quote.items.Count -eq 2)

Assert-QuotationResult "Creation ETag" `
    ($etag -match '^"[0-9a-f-]{36}"$')

Assert-QuotationResult "Client version ignored" `
    ($etag.Trim('"') -ne $body.version)

Assert-QuotationResult "Location header" `
    (-not [string]::IsNullOrWhiteSpace(
        [string]$created.Headers["Location"]
    ))

Assert-QuotationResult "Version hidden from JSON" `
    ($null -eq $quote.PSObject.Properties["version"])

# Verify persisted data.

$detail = Invoke-QuotationCheck `
    $admin GET "$path/$id" 200

$saved = $detail.Content | ConvertFrom-Json

Assert-QuotationResult "Persisted reference" `
    ($saved.reference -eq $quote.reference)

Assert-QuotationResult "Stable ETag" `
    ([string]$detail.Headers["ETag"] -ceq $etag)

Assert-QuotationResult "Item order" `
    ($saved.items[0].description -eq "Laptop")

# Update request.

$update = @{
    customerId = $customerA
    items = @(
        @{
            description = "Updated keyboard"
            quantity = 3
            unitPrice = 750
        }
    )
}

# Missing CSRF on update.

$null = Invoke-QuotationCheck `
    $sales PUT "$path/$id" 400 `
    $update @{ "If-Match" = $etag }

# Missing If-Match.

$headers = Get-QuotationHeaders $sales

$null = Invoke-QuotationCheck `
    $sales PUT "$path/$id" 428 `
    $update $headers

# Invalid If-Match.

foreach ($invalid in @(
    "*",
    "invalid",
    "W/$etag",
    "$etag, $etag"
)) {
    $invalidHeaders = Get-QuotationHeaders $sales $invalid

    $null = Invoke-QuotationCheck `
        $sales PUT "$path/$id" 400 `
        $update $invalidHeaders
}

# Valid update.

$originalHeaders = Get-QuotationHeaders $sales $etag

$updatedResponse = Invoke-QuotationCheck `
    $sales PUT "$path/$id" 200 `
    $update $originalHeaders

$updated = $updatedResponse.Content | ConvertFrom-Json
$newETag = [string]$updatedResponse.Headers["ETag"]

Assert-QuotationResult "Updated total" `
    ($updated.totalAmount -eq 2250)

Assert-QuotationResult "Replacement items" `
    ($updated.items.Count -eq 1)

Assert-QuotationResult "Updated description" `
    ($updated.items[0].description -eq "Updated keyboard")

Assert-QuotationResult "Reference unchanged" `
    ($updated.reference -eq $quote.reference)

Assert-QuotationResult "Creation timestamp unchanged" `
    ($updated.createdAt -eq $quote.createdAt)

Assert-QuotationResult "ETag rotated" `
    ($newETag -cne $etag -and
     -not [string]::IsNullOrWhiteSpace($newETag))

# Stale version.

$null = Invoke-QuotationCheck `
    $sales PUT "$path/$id" 412 `
    $body $originalHeaders

# Missing customer.

$missingCustomer = @{
    customerId = [guid]::NewGuid().ToString()
    items = @()
}

$currentHeaders = Get-QuotationHeaders $sales $newETag

$null = Invoke-QuotationCheck `
    $sales PUT "$path/$id" 404 `
    $missingCustomer $currentHeaders

# Invalid nested item.

$invalidItem = @{
    customerId = $customerA
    items = @(
        @{
            description = "Invalid item"
            quantity = 0
            unitPrice = 100
        }
    )
}

$null = Invoke-QuotationCheck `
    $sales PUT "$path/$id" 400 `
    $invalidItem $currentHeaders

# Monetary line overflow.

$overflow = @{
    customerId = $customerA
    items = @(
        @{
            description = "Overflow"
            quantity = 2
            unitPrice = 999999999.99
        }
    )
}

$null = Invoke-QuotationCheck `
    $sales PUT "$path/$id" 400 `
    $overflow $currentHeaders

# Monetary aggregate overflow.

$aggregate = @{
    customerId = $customerA
    items = @(
        @{
            description = "First"
            quantity = 1
            unitPrice = 600000000
        }
        @{
            description = "Second"
            quantity = 1
            unitPrice = 600000000
        }
    )
}

$null = Invoke-QuotationCheck `
    $sales PUT "$path/$id" 400 `
    $aggregate $currentHeaders

# Rejected writes must preserve stored data.

$unchangedResponse = Invoke-QuotationCheck `
    $sales GET "$path/$id" 200

$unchanged = $unchangedResponse.Content | ConvertFrom-Json

Assert-QuotationResult "Rejected writes preserved total" `
    ($unchanged.totalAmount -eq 2250)

Assert-QuotationResult "Rejected writes preserved items" `
    ($unchanged.items.Count -eq 1 -and
     $unchanged.items[0].description -eq "Updated keyboard")

Assert-QuotationResult "Rejected writes preserved ETag" `
    ([string]$unchangedResponse.Headers["ETag"] -ceq $newETag)

# Archive dedicated customer A.

$adminHeaders = Get-QuotationHeaders $admin

$null = Invoke-QuotationCheck `
    $admin PATCH "/customers/$customerA/archive" 204 `
    $null $adminHeaders

# Historical quotation remains readable.

$history = Invoke-QuotationCheck `
    $sales GET "$path/$id" 200

$historicalQuote = $history.Content | ConvertFrom-Json

Assert-QuotationResult "Archived customer history preserved" `
    ($historicalQuote.customerId -eq $customerA)

# Archived customer cannot receive a new quotation.

$salesHeaders = Get-QuotationHeaders $sales

$null = Invoke-QuotationCheck `
    $sales POST $path 409 $body $salesHeaders

# Archived customer cannot remain selected.

$currentHeaders = Get-QuotationHeaders $sales $newETag

$null = Invoke-QuotationCheck `
    $sales PUT "$path/$id" 409 `
    $update $currentHeaders

# Reassign to an active customer.

$reassign = @{
    customerId = $customerB
    items = @()
}

$reassignedResponse = Invoke-QuotationCheck `
    $sales PUT "$path/$id" 200 `
    $reassign $currentHeaders

$reassigned = $reassignedResponse.Content | ConvertFrom-Json

Assert-QuotationResult "Active customer reassignment" `
    ($reassigned.customerId -eq $customerB)

Assert-QuotationResult "Empty draft accepted" `
    ($reassigned.items.Count -eq 0)

Assert-QuotationResult "Empty draft total" `
    ($reassigned.totalAmount -eq 0)

$raceETag = [string]$reassignedResponse.Headers["ETag"]

# Parallel update requests.

$raceA = @{
    customerId = $customerB
    items = @(
        @{
            description = "Parallel A"
            quantity = 1
            unitPrice = 100
        }
    )
}

$raceB = @{
    customerId = $customerB
    items = @(
        @{
            description = "Parallel B"
            quantity = 1
            unitPrice = 200
        }
    )
}

$clientA = New-QuotationHttpClient $sales
$clientB = New-QuotationHttpClient $admin

try {
    $headersA = Get-QuotationHeaders $sales $raceETag
    $headersB = Get-QuotationHeaders $admin $raceETag

    $requestA = New-QuotationHttpRequest `
        "PUT" "$path/$id" $raceA $headersA

    $requestB = New-QuotationHttpRequest `
        "PUT" "$path/$id" $raceB $headersB

    $race = Invoke-QuotationPair `
        $clientA $clientB $requestA $requestB

    Write-Host "Parallel PUT: $($race.StatusA), $($race.StatusB)"

    $statuses = @(
        $race.StatusA,
        $race.StatusB
    ) | Sort-Object

    Assert-QuotationResult "One parallel update succeeds" `
        ($statuses[0] -eq 200 -and $statuses[1] -eq 412)

    $winner = if ($race.StatusA -eq 200) {
        $raceA
    }
    else {
        $raceB
    }

    $finalResponse = Invoke-QuotationCheck `
        $sales GET "$path/$id" 200

    $final = $finalResponse.Content | ConvertFrom-Json

    Assert-QuotationResult "Winning item persisted" `
        ($final.items.Count -eq 1 -and
         $final.items[0].description -eq
         $winner.items[0].description)

    Assert-QuotationResult "Winning amount persisted" `
        ($final.totalAmount -eq $winner.items[0].unitPrice)

    Assert-QuotationResult "Parallel update rotated ETag" `
        ([string]$finalResponse.Headers["ETag"] -cne $raceETag)

    # Parallel reference generation.

    $createHeadersA = Get-QuotationHeaders $sales
    $createHeadersB = Get-QuotationHeaders $admin

    $createRequestA = New-QuotationHttpRequest `
        "POST" $path $raceA $createHeadersA

    $createRequestB = New-QuotationHttpRequest `
        "POST" $path $raceB $createHeadersB

    $pair = Invoke-QuotationPair `
        $clientA $clientB $createRequestA $createRequestB

    Write-Host "Parallel POST: $($pair.StatusA), $($pair.StatusB)"

    Assert-QuotationResult "Parallel creation succeeds" `
        ($pair.StatusA -eq 201 -and $pair.StatusB -eq 201)

    $first = $pair.BodyA | ConvertFrom-Json
    $second = $pair.BodyB | ConvertFrom-Json

    Assert-QuotationResult "Distinct references" `
        ($first.reference -ne $second.reference -and
         $first.reference -match '^QUO-\d{4}-\d{4,}$' -and
         $second.reference -match '^QUO-\d{4}-\d{4,}$')

    Assert-QuotationResult "Distinct quotation IDs" `
        ($first.id -ne $second.id)

    # Compare every returned field except status. ETag is a response header.
    function Get-QuotationSnapshot($Quote) {
        return ($Quote | Select-Object -Property * -ExcludeProperty status |
            ConvertTo-Json -Depth 10 -Compress)
    }

    # The two POST responses above are independent drafts for customer B.
    $one = "$path/$($first.id)"
    $two = "$path/$($second.id)"
    $send = @{ status = "Sent" }
    $read = Invoke-QuotationCheck $sales GET $one 200
    $tag = [string]$read.Headers["ETag"]
    $h = Get-QuotationHeaders $sales $tag
    $null = Invoke-QuotationCheck $anonymous PATCH "$one/status" 401 $send
    $sales.Headers.Remove("X-CSRF-TOKEN") | Out-Null
    $sales.Headers.Remove("If-Match") | Out-Null
    $null = Invoke-QuotationCheck $sales PATCH "$one/status" 400 $send @{"If-Match"=$tag}
    $sales.Headers.Remove("If-Match") | Out-Null
    $null = Invoke-QuotationCheck $sales PATCH "$one/status" 428 $send (Get-QuotationHeaders $sales)
    $null = Invoke-QuotationCheck $sales PATCH "$one/status" 400 $send (Get-QuotationHeaders $sales "*")
    $null = Invoke-QuotationCheck $sales PATCH "$one/status" 400 @{status="1"} $h
    $null = Invoke-QuotationCheck $sales PATCH "$one/status" 409 @{status="Accepted"} $h
    $missing = "$path/$([guid]::NewGuid())/status"
    $null = Invoke-QuotationCheck $sales PATCH $missing 404 $send $h

    $sent = Invoke-QuotationCheck $sales PATCH "$one/status" 200 $send $h
    $sentTag = [string]$sent.Headers["ETag"]
    $data = $sent.Content | ConvertFrom-Json
    Assert-QuotationResult "Sent and version rotated" ($data.status -ceq "Sent" -and $sentTag -and $sentTag -cne $tag)
    Assert-QuotationResult "Content preserved" ($data.reference -ceq $first.reference -and $data.totalAmount -eq $first.totalAmount)
    Assert-QuotationResult "All sent fields preserved" (
        (Get-QuotationSnapshot $data) -ceq (Get-QuotationSnapshot $first)
    )
    $null = Invoke-QuotationCheck $sales PATCH "$one/status" 412 $send $h
    $fresh = Get-QuotationHeaders $sales $sentTag
    $null = Invoke-QuotationCheck $sales PATCH "$one/status" 409 $send $fresh
    $null = Invoke-QuotationCheck $sales PUT $one 409 $raceA $fresh

    $read = Invoke-QuotationCheck $sales GET $two 200
    $tag = [string]$read.Headers["ETag"]
    $req1 = New-QuotationHttpRequest "PATCH" "$two/status" $send (Get-QuotationHeaders $sales $tag)
    $req2 = New-QuotationHttpRequest "PUT" $two $raceA (Get-QuotationHeaders $admin $tag)
    $mixed = Invoke-QuotationPair $clientA $clientB $req1 $req2
    Assert-QuotationResult "PATCH vs PUT" ((@($mixed.StatusA,$mixed.StatusB) | Sort-Object) -join ',' -eq '200,412')
    $read = Invoke-QuotationCheck $sales GET $two 200
    $after = $read.Content | ConvertFrom-Json
    $nextTag = [string]$read.Headers["ETag"]
    Assert-QuotationResult "Mixed race version" ($nextTag -and $nextTag -cne $tag)
    if ($mixed.StatusA -eq 200) {
        Assert-QuotationResult "PATCH won" ($after.status -ceq "Sent" -and $after.totalAmount -eq $second.totalAmount)
    } else {
        Assert-QuotationResult "PUT won" ($after.status -ceq "Draft" -and $after.totalAmount -eq 100)
        $read = Invoke-QuotationCheck $sales PATCH "$two/status" 200 $send (Get-QuotationHeaders $sales $nextTag)
        $nextTag = [string]$read.Headers["ETag"]
    }

    # Two conflicting decisions share the exact same Sent version.
    $draftResponse = Invoke-QuotationCheck $sales POST $path 201 $raceA (Get-QuotationHeaders $sales)
    $decisionPath = "$path/$(($draftResponse.Content | ConvertFrom-Json).id)"
    $draftHeaders = Get-QuotationHeaders $sales ([string]$draftResponse.Headers["ETag"])
    $pending = Invoke-QuotationCheck $sales PATCH "$decisionPath/status" 200 $send $draftHeaders
    $sharedTag = [string]$pending.Headers["ETag"]
    $yes = New-QuotationHttpRequest "PATCH" "$decisionPath/status" @{status="Accepted"} (Get-QuotationHeaders $sales $sharedTag)
    $no = New-QuotationHttpRequest "PATCH" "$decisionPath/status" @{status="Rejected"} (Get-QuotationHeaders $admin $sharedTag)
    $pairResult = Invoke-QuotationPair $clientA $clientB $yes $no
    $codes = @($pairResult.StatusA, $pairResult.StatusB) | Sort-Object
    Assert-QuotationResult "PATCH vs PATCH" (($codes -join ',') -eq "200,412")
    $winnerStatus = if ($pairResult.StatusA -eq 200) { "Accepted" } else { "Rejected" }
    $decision = Invoke-QuotationCheck $sales GET $decisionPath 200
    $record = $decision.Content | ConvertFrom-Json
    $decisionTag = [string]$decision.Headers["ETag"]
    Assert-QuotationResult "Only winning decision persisted" (
        $record.status -ceq $winnerStatus -and $decisionTag -and $decisionTag -cne $sharedTag
    )
    Assert-QuotationResult "Decision preserved content" (
        (Get-QuotationSnapshot $record) -ceq (Get-QuotationSnapshot ($pending.Content | ConvertFrom-Json))
    )

    $emptyBody = @{customerId=$customerB; items=@()}
    $emptyDraft = Invoke-QuotationCheck $sales POST $path 201 $emptyBody (Get-QuotationHeaders $sales)
    $emptyId = ($emptyDraft.Content | ConvertFrom-Json).id
    $emptyHeaders = Get-QuotationHeaders $sales ([string]$emptyDraft.Headers["ETag"])
    $null = Invoke-QuotationCheck $sales PATCH "$path/$emptyId/status" 409 $send $emptyHeaders

    $blocked = Invoke-QuotationCheck $sales POST $path 201 $raceA (Get-QuotationHeaders $sales)
    $blockedId = ($blocked.Content | ConvertFrom-Json).id
    $blockedHeaders = Get-QuotationHeaders $sales ([string]$blocked.Headers["ETag"])
    $null = Invoke-QuotationCheck $admin PATCH "/customers/$customerB/archive" 204 $null (Get-QuotationHeaders $admin)
    $null = Invoke-QuotationCheck $sales PATCH "$path/$blockedId/status" 409 $send $blockedHeaders
    $check = Invoke-QuotationCheck $sales GET "$path/$blockedId" 200
    Assert-QuotationResult "Archived draft unchanged" (( $check.Content | ConvertFrom-Json ).status -ceq "Draft" -and [string]$check.Headers["ETag"] -ceq [string]$blocked.Headers["ETag"])
    $accepted = Invoke-QuotationCheck $admin PATCH "$one/status" 200 @{status="Accepted"} (Get-QuotationHeaders $admin $sentTag)
    $rejected = Invoke-QuotationCheck $sales PATCH "$two/status" 200 @{status="Rejected"} (Get-QuotationHeaders $sales $nextTag)
    Assert-QuotationResult "Accepted after archive" (($accepted.Content | ConvertFrom-Json).status -ceq "Accepted")
    Assert-QuotationResult "Rejected after archive" (($rejected.Content | ConvertFrom-Json).status -ceq "Rejected")
    $null = Invoke-QuotationCheck $sales PATCH "$one/status" 409 $send (Get-QuotationHeaders $sales ([string]$accepted.Headers["ETag"]))
}
finally {
    $clientA.Dispose()
    $clientB.Dispose()
}

Write-Host ""
if ($VerifyAfterRestart) {
    Write-Host "Restart the development API in the other terminal. Keep this window open."
    $answer = Read-Host "Type RESTARTED when the API is ready"
    if ($answer -cne "RESTARTED") { throw "Restart verification incomplete." }
    $reader = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    Connect-QuotationTest $reader "mert@example.com"
    foreach ($prior in @($accepted, $rejected, $decision)) {
        $before = $prior.Content | ConvertFrom-Json
        $again = Invoke-QuotationCheck $reader GET "$path/$($before.id)" 200
        $now = $again.Content | ConvertFrom-Json
        Assert-QuotationResult "Reloaded $($before.id) after operator-confirmed restart" (
            $now.status -ceq $before.status -and
            (Get-QuotationSnapshot $now) -ceq (Get-QuotationSnapshot $before) -and
            [string]$again.Headers["ETag"] -ceq [string]$prior.Headers["ETag"]
        )
    }
}

Write-Host "Passed checks: $script:passed" `
    -ForegroundColor Green

Write-Host "Quotation write checks completed." `
    -ForegroundColor Green

Write-Host "Persistence verification:"
Write-Host "Quotation ID: $id"
Write-Host "Reference: $($final.reference)"
Write-Host "Customer ID: $($final.customerId)"
Write-Host "Total: $($final.totalAmount)"
Write-Host "Description: $($final.items[0].description)"
Write-Host "ETag: $($finalResponse.Headers['ETag'])"