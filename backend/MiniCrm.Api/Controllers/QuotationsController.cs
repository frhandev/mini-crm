using Microsoft.AspNetCore.Mvc;
using MiniCrm.Application.Quotations;
using MiniCrm.Infrastructure.Quotations;

namespace MiniCrm.Api.Controllers;

[ApiController]
[Route("api/quotations")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class QuotationsController(QuotationService service) : ControllerBase
{
    [HttpGet]
    public Task<QuotationListResponse> List(
        [FromQuery] QuotationListQuery query,
        CancellationToken ct
    )
    {
        return service.ListAsync(query, ct);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<QuotationResponse>> Get(Guid id, CancellationToken ct)
    {
        if (id == Guid.Empty)
        {
            return BadRequest();
        }

        var result = await service.GetAsync(id, ct);

        if (result is null)
        {
            return NotFound();
        }

        Response.Headers.ETag = $"\"{result.Value.Version:D}\"";

        return Ok(result.Value.Data);
    }

    [HttpPost]
    public async Task<ActionResult<QuotationResponse>> Create(
        [FromBody] QuotationWriteRequest request,
        CancellationToken ct
    )
    {
        var result = await service.CreateAsync(request, ct);

        if (result.Error != QuotationWriteError.None)
        {
            return WriteFailure(result.Error);
        }

        var data = result.Data
            ?? throw new InvalidOperationException("Missing quotation response.");

        var version = result.Version
            ?? throw new InvalidOperationException("Missing quotation version.");

        Response.Headers.ETag = $"\"{version:D}\"";

        return CreatedAtAction(nameof(Get), new { id = data.Id }, data);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<QuotationResponse>> Update(
        Guid id,
        [FromBody] QuotationWriteRequest request,
        CancellationToken ct
    )
    {
        var error = CheckPreconditions(id, out var version);
        if (error is not null)
        {
            return error;
        }

        return WriteResponse(await service.UpdateAsync(id, request, version, ct));
    }

    [HttpPatch("{id}/status")]
    public async Task<ActionResult<QuotationResponse>> ChangeStatus(
        Guid id,
        [FromBody] ChangeQuotationStatusRequest request,
        CancellationToken ct
    )
    {
        var error = CheckPreconditions(id, out var version);
        if (error is not null)
        {
            return error;
        }

        if (
            !Enum.TryParse<MiniCrm.Domain.Enums.QuotationStatus>(request.Status, out var target)
            || !Enum.IsDefined(target)
            || target.ToString() != request.Status
        )
        {
            return BadRequest();
        }

        return WriteResponse(await service.ChangeStatusAsync(id, target, version, ct));
    }

    private ActionResult? CheckPreconditions(Guid id, out Guid expectedVersion)
    {
        expectedVersion = Guid.Empty;
        if (id == Guid.Empty)
        {
            return BadRequest();
        }

        if (!Request.Headers.TryGetValue("If-Match", out var values))
        {
            return Problem(
                statusCode: StatusCodes.Status428PreconditionRequired,
                title: "An If-Match header is required."
            );
        }

        if (values.Count != 1 || !TryReadVersion(values[0], out expectedVersion))
        {
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "A single strong quotation ETag is required."
            );
        }

        return null;
    }

    private ActionResult<QuotationResponse> WriteResponse(QuotationWriteResult result)
    {
        if (result.Error != QuotationWriteError.None)
        {
            return WriteFailure(result.Error);
        }

        var data = result.Data
            ?? throw new InvalidOperationException("Missing quotation response.");

        var version = result.Version
            ?? throw new InvalidOperationException("Missing quotation version.");

        Response.Headers.ETag = $"\"{version:D}\"";

        return Ok(data);
    }

    private static bool TryReadVersion(string? value, out Guid version)
    {
        version = Guid.Empty;

        var tag = value?.Trim();

        return tag is { Length: 38 }
            && tag[0] == '"'
            && tag[^1] == '"'
            && Guid.TryParseExact(tag.AsSpan(1, 36), "D", out version)
            && version != Guid.Empty
            && string.Equals(tag, $"\"{version:D}\"", StringComparison.Ordinal);
    }

    private ActionResult WriteFailure(QuotationWriteError error)
    {
        return error switch
        {
            QuotationWriteError.NotFound => NotFound(),

            QuotationWriteError.ArchivedCustomer => Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "The selected customer is archived."
            ),

            QuotationWriteError.InvalidTransition => Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "The quotation cannot move to the requested status."
            ),

            QuotationWriteError.NotDraft => Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "Only draft quotations can be edited."
            ),

            QuotationWriteError.InvalidAmount => Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Invalid quotation amount."
            ),

            QuotationWriteError.VersionConflict => Problem(
                statusCode: StatusCodes.Status412PreconditionFailed,
                title: "The quotation has changed."
            ),

            QuotationWriteError.ReferenceConflict => Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "Quotation reference conflict."
            ),

            _ => throw new InvalidOperationException("Unexpected quotation write result."),
        };
    }
}
