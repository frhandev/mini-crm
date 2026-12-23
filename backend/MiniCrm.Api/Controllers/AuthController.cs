using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using MiniCrm.Api.Authentication;
using MiniCrm.Infrastructure.Identity;

namespace MiniCrm.Api.Controllers;

[ApiController]
[Route("api/auth")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class AuthController(
    UserManager<ApplicationUser> users,
    SignInManager<ApplicationUser> signIn,
    IAntiforgery antiforgery
) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("csrf")]
    public ActionResult<CsrfResponse> GetCsrf()
    {
        var tokens = antiforgery.GetAndStoreTokens(HttpContext);

        return Ok(new CsrfResponse(tokens.RequestToken!));
    }

    [AllowAnonymous]
    [EnableRateLimiting(AuthenticationConfiguration.LoginRatePolicy)]
    [HttpPost("login")]
    public async Task<ActionResult<AuthUserResponse>> Login(LoginRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Email))
        {
            return BadRequest();
        }

        var user = await users.FindByEmailAsync(request.Email.Trim());

        if (user is null || !user.IsActive)
        {
            return Unauthorized();
        }

        var roles = await users.GetRolesAsync(user);

        if (
            roles.Count != 1
            || (!roles.Contains(AppRoles.Admin) && !roles.Contains(AppRoles.SalesEmployee))
        )
        {
            return Unauthorized();
        }

        var result = await signIn.PasswordSignInAsync(
            user,
            request.Password,
            isPersistent: false,
            lockoutOnFailure: true
        );

        if (!result.Succeeded)
        {
            return Unauthorized();
        }

        return Ok(await MapUserAsync(user));
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<AuthUserResponse>> Me()
    {
        var user = await users.GetUserAsync(User);

        if (user is null || !user.IsActive)
        {
            return Unauthorized();
        }

        return Ok(await MapUserAsync(user));
    }

    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        var user = await users.GetUserAsync(User);

        if (user is null)
        {
            return Unauthorized();
        }

        var result = await users.UpdateSecurityStampAsync(user);

        if (!result.Succeeded)
        {
            return Problem(statusCode: StatusCodes.Status500InternalServerError);
        }

        await signIn.SignOutAsync();

        return NoContent();
    }

    private async Task<AuthUserResponse> MapUserAsync(ApplicationUser user)
    {
        return new AuthUserResponse(
            user.Id,
            user.Name,
            user.Email!,
            await users.IsInRoleAsync(user, AppRoles.Admin),
            user.IsActive
        );
    }
}
