using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
using MiniCrm.Application.Settings;
using MiniCrm.Infrastructure.Persistence;

namespace MiniCrm.Infrastructure.Settings;

public sealed class CompanySettingsService(ApplicationDbContext db)
{
    private const int SettingsId = 1;

    private const string DefaultCompanyName = "Yakamoz Çözümleri";
    private const string DefaultContactEmail = "bilgi@example.com";

    private const string Language = "tr-TR";
    private const string Currency = "TRY";

    public async Task<CompanySettingsResponse> GetAsync(CancellationToken ct)
    {
        var settings = await db
            .CompanySettings.AsNoTracking()
            .SingleOrDefaultAsync(item => item.Id == SettingsId, ct);

        return settings is null
            ? Map(DefaultCompanyName, DefaultContactEmail)
            : Map(settings.CompanyName, settings.ContactEmail);
    }

    public async Task<CompanySettingsResponse?> UpdateAsync(
        UpdateCompanySettingsRequest request,
        CancellationToken ct
    )
    {
        var companyName = request.CompanyName.Trim();
        var contactEmail = request.ContactEmail.Trim();

        if (
            string.IsNullOrWhiteSpace(companyName)
            || companyName.Length > 150
            || companyName.Contains('\0')
            || string.IsNullOrWhiteSpace(contactEmail)
            || contactEmail.Length > 254
            || contactEmail.Contains('\0')
            || !new EmailAddressAttribute().IsValid(contactEmail)
        )
        {
            return null;
        }

        await db.Database.ExecuteSqlInterpolatedAsync(
            $"""
            INSERT INTO "CompanySettings"
                ("Id", "CompanyName", "ContactEmail")
            VALUES
                ({SettingsId}, {companyName}, {contactEmail})
            ON CONFLICT ("Id")
            DO UPDATE SET
                "CompanyName" = EXCLUDED."CompanyName",
                "ContactEmail" = EXCLUDED."ContactEmail";
            """,
            ct
        );

        return Map(companyName, contactEmail);
    }

    private static CompanySettingsResponse Map(string companyName, string contactEmail)
    {
        return new CompanySettingsResponse(companyName, contactEmail, Language, Currency);
    }
}
