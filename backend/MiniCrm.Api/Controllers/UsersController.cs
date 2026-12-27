using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MiniCrm.Application.Users;
using MiniCrm.Infrastructure.Identity;
using MiniCrm.Infrastructure.Users;

namespace MiniCrm.Api.Controllers;

[ApiController]
[Authorize(Roles = AppRoles.Admin)]
[Route("api/users")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class UsersController(UserManagementService service) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<UserResponse>>> List(CancellationToken ct)
    {
        return Ok(await service.ListAsync(ct));
    }

    [HttpPost]
    public async Task<ActionResult<UserResponse>> Create(
        [FromBody] CreateUserRequest request,
        CancellationToken ct
    )
    {
        if (!TryGetActorId(out var actorId))
        {
            return Unauthorized();
        }

        var result = await service.CreateAsync(actorId, request, ct);

        return WriteResponse(result, StatusCodes.Status201Created);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<UserResponse>> Update(
        Guid id,
        [FromBody] UpdateUserRequest request,
        CancellationToken ct
    )
    {
        if (!TryGetActorId(out var actorId))
        {
            return Unauthorized();
        }

        return WriteResponse(await service.UpdateAsync(actorId, id, request, ct));
    }

    [HttpPatch("{id}/deactivate")]
    public async Task<ActionResult<UserResponse>> Deactivate(Guid id, CancellationToken ct)
    {
        if (!TryGetActorId(out var actorId))
        {
            return Unauthorized();
        }

        return WriteResponse(await service.DeactivateAsync(actorId, id, ct));
    }

    private bool TryGetActorId(out Guid id)
    {
        return Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out id)
            && id != Guid.Empty;
    }

    private ActionResult<UserResponse> WriteResponse(
        UserWriteResult result,
        int successStatus = StatusCodes.Status200OK
    )
    {
        return result.Error switch
        {
            UserWriteError.None => StatusCode(successStatus, result.Data),

            UserWriteError.InvalidInput => Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Invalid user information or password."
            ),

            UserWriteError.Unauthorized => Unauthorized(),

            UserWriteError.Forbidden => Forbid(),

            UserWriteError.NotFound => NotFound(),

            UserWriteError.DuplicateEmail => Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "The email address is already in use."
            ),

            UserWriteError.SelfRoleChange => Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "You cannot remove your own administrator role."
            ),

            UserWriteError.SelfDeactivation => Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "You cannot deactivate your own account."
            ),

            UserWriteError.LastActiveAdmin => Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "At least one active administrator is required."
            ),

            UserWriteError.Conflict => Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "The user operation could not be completed."
            ),

            _ => throw new InvalidOperationException("Unexpected user write result."),
        };
    }
}
