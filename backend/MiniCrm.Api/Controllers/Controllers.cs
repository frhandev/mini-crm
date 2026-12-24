using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MiniCrm.Application.Customers;
using MiniCrm.Infrastructure.Customers;
using MiniCrm.Infrastructure.Identity;

namespace MiniCrm.Api.Controllers;

[ApiController]
[Route("api/customers")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class CustomersController(CustomerService service) : ControllerBase
{
    private static string Tag(CustomerResponse customer) =>
        "\""
        + Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(customer)))
        + "\"";

    [HttpGet]
    public Task<CustomerListResponse> List(
        [FromQuery] CustomerListQuery query,
        CancellationToken ct
    ) => service.ListAsync(query, ct);

    [HttpGet("{id}")]
    public async Task<ActionResult<CustomerResponse>> Get(Guid id, CancellationToken ct)
    {
        var customer = await service.GetAsync(id, ct);

        if (customer is null)
        {
            return NotFound();
        }

        Response.Headers.ETag = Tag(customer);

        return Ok(customer);
    }

    [HttpPost]
    public async Task<ActionResult<CustomerResponse>> Create(
        SaveCustomerRequest input,
        CancellationToken ct
    )
    {
        var customer = await service.CreateAsync(input, ct);

        return CreatedAtAction(nameof(Get), new { id = customer.Id }, customer);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<CustomerResponse>> Update(
        Guid id,
        SaveCustomerRequest input,
        [FromHeader(Name = "If-Match")] string? expected,
        CancellationToken ct
    )
    {
        var current = await service.GetAsync(id, ct);

        if (current is null)
        {
            return NotFound();
        }

        if (string.IsNullOrWhiteSpace(expected))
        {
            return StatusCode(428);
        }

        if (expected != Tag(current))
        {
            return StatusCode(412);
        }

        var updated = await service.UpdateAsync(current, input, ct);

        return updated is null ? StatusCode(412) : Ok(updated);
    }

    [Authorize(Roles = AppRoles.Admin)]
    [HttpPatch("{id}/archive")]
    public async Task<IActionResult> Archive(Guid id, CancellationToken ct) =>
        await service.ArchiveAsync(id, ct) ? NoContent() : NotFound();
}
