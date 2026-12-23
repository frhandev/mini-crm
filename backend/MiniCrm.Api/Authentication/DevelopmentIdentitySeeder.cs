using Microsoft.AspNetCore.Identity;
using MiniCrm.Infrastructure.Identity;
using MiniCrm.Infrastructure.Persistence;

namespace MiniCrm.Api.Authentication;

public static class DevelopmentIdentitySeeder
{
    public static async Task SeedAsync(IServiceProvider services, IConfiguration configuration)
    {
        await using var scope = services.CreateAsyncScope();

        var database = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();

        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        var accounts = new[]
        {
            new SeedAccount(
                "Selin Yalçın",
                "selin@example.com",
                AppRoles.Admin,
                true,
                configuration["AuthSeed:AdminPassword"]
            ),
            new SeedAccount(
                "Mert Öz",
                "mert@example.com",
                AppRoles.SalesEmployee,
                true,
                configuration["AuthSeed:SalesPassword"]
            ),
            new SeedAccount(
                "Ayça Deniz",
                "ayca@example.com",
                AppRoles.SalesEmployee,
                false,
                configuration["AuthSeed:InactivePassword"]
            ),
        };

        if (accounts.Any(account => string.IsNullOrWhiteSpace(account.Password)))
        {
            throw new InvalidOperationException(
                "All development seed passwords must be configured."
            );
        }

        await using var transaction = await database.Database.BeginTransactionAsync();

        foreach (var role in new[] { AppRoles.Admin, AppRoles.SalesEmployee })
        {
            if (!await roles.RoleExistsAsync(role))
            {
                EnsureSuccess(await roles.CreateAsync(new IdentityRole<Guid>(role)));
            }
        }

        foreach (var account in accounts)
        {
            var existing = await users.FindByEmailAsync(account.Email);

            if (existing is not null)
            {
                var existingRoles = await users.GetRolesAsync(existing);

                if (
                    existing.IsActive != account.Active
                    || existingRoles.Count != 1
                    || !existingRoles.Contains(account.Role)
                )
                {
                    throw new InvalidOperationException(
                        "Existing account conflicts with development seed."
                    );
                }

                continue;
            }

            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                Name = account.Name,
                Email = account.Email,
                UserName = account.Email,
                EmailConfirmed = true,
                IsActive = account.Active,
                LockoutEnabled = true,
            };

            EnsureSuccess(await users.CreateAsync(user, account.Password!));

            EnsureSuccess(await users.AddToRoleAsync(user, account.Role));
        }

        await transaction.CommitAsync();
    }

    private static void EnsureSuccess(IdentityResult result)
    {
        if (result.Succeeded)
            return;

        throw new InvalidOperationException(
            string.Join(", ", result.Errors.Select(error => error.Code))
        );
    }

    private sealed record SeedAccount(
        string Name,
        string Email,
        string Role,
        bool Active,
        string? Password
    );
}
