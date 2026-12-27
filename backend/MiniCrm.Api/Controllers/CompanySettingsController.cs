using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MiniCrm.Application.Settings;
using MiniCrm.Infrastructure.Identity;
using MiniCrm.Infrastructure.Settings;

namespace MiniCrm.Api.Controllers;

[ApiController]
[Authorize(Roles = AppRoles.Admin)]
[Route("api/settings/company")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class CompanySettingsController(CompanySettingsService service) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<CompanySettingsResponse>> Get(CancellationToken ct)
    {
        return Ok(await service.GetAsync(ct));
    }

    [HttpPut]
    public async Task<ActionResult<CompanySettingsResponse>> Update(
        [FromBody] UpdateCompanySettingsRequest request,
        CancellationToken ct
    )
    {
        var result = await service.UpdateAsync(request, ct);

        if (result is null)
        {
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Invalid company settings."
            );
        }

        return Ok(result);
    }
}
