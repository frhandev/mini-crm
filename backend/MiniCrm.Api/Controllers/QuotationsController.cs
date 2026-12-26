using Microsoft.AspNetCore.Mvc;
using MiniCrm.Application.Quotations;
using MiniCrm.Infrastructure.Quotations;

namespace MiniCrm.Api.Controllers;

[ApiController]
[Route("api/quotations")]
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
}
