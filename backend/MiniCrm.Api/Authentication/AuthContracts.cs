using System.ComponentModel.DataAnnotations;

namespace MiniCrm.Api.Authentication;

public sealed record LoginRequest(
    [Required, EmailAddress, StringLength(254)] string Email,
    [Required, StringLength(256)] string Password
);

public sealed record AuthUserResponse(Guid Id, string Name, string Email, bool Admin, bool Active);

public sealed record CsrfResponse(string Token);
