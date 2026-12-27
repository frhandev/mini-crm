using System.ComponentModel.DataAnnotations;

namespace MiniCrm.Application.Users;

public sealed record CreateUserRequest
{
    [Required]
    [StringLength(100)]
    [RegularExpression(@"[^\x00]+")]
    public string Name { get; init; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(254)]
    public string Email { get; init; } = string.Empty;

    [Required]
    public bool? Admin { get; init; }

    [Required]
    [StringLength(256, MinimumLength = 12)]
    public string Password { get; init; } = string.Empty;
}

public sealed record UpdateUserRequest
{
    [Required]
    [StringLength(100)]
    [RegularExpression(@"[^\x00]+")]
    public string Name { get; init; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(254)]
    public string Email { get; init; } = string.Empty;

    [Required]
    public bool? Admin { get; init; }
}
