using System.ComponentModel.DataAnnotations;

namespace MiniCrm.Application.Settings;

public sealed record CompanySettingsResponse(
    string CompanyName,
    string ContactEmail,
    string Language,
    string Currency
);

public sealed record UpdateCompanySettingsRequest
{
    [Required]
    [StringLength(150)]
    [RegularExpression(@"[^\x00]+")]
    public string CompanyName { get; init; } = string.Empty;

    [Required]
    [EmailAddress]
    [StringLength(254)]
    [RegularExpression(@"[^\x00]+")]
    public string ContactEmail { get; init; } = string.Empty;
}
