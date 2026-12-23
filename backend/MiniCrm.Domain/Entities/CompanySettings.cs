namespace MiniCrm.Domain.Entities;

public sealed class CompanySettings
{
    public int Id { get; set; } = 1;

    public string CompanyName { get; set; } = string.Empty;

    public string ContactEmail { get; set; } = string.Empty;
}
