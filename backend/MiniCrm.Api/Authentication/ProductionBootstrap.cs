using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using MiniCrm.Infrastructure.Identity;
using MiniCrm.Infrastructure.Persistence;

namespace MiniCrm.Api.Authentication;

public static class ProductionBootstrap
{
    public static async Task InitializeAsync(
        IServiceProvider services,
        IConfiguration configuration
    )
    {
        await using var scope = services.CreateAsyncScope();

        var database = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();

        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        await database.Database.MigrateAsync();

        await using var transaction = await database.Database.BeginTransactionAsync();

        await database.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(904001)");

        foreach (var role in new[] { AppRoles.Admin, AppRoles.SalesEmployee })
        {
            if (!await roles.RoleExistsAsync(role))
            {
                EnsureSuccess(await roles.CreateAsync(new IdentityRole<Guid>(role)));
            }
        }

        if (await users.Users.AnyAsync())
        {
            var admins = await users.GetUsersInRoleAsync(AppRoles.Admin);

            if (!admins.Any(user => user.IsActive))
            {
                throw new InvalidOperationException(
                    "No active administrator exists. Manual recovery is required."
                );
            }

            await transaction.CommitAsync();

            Console.WriteLine("Database initialized. Existing accounts preserved.");

            return;
        }

        var name = configuration["Bootstrap:AdminName"]?.Trim();
        var email = configuration["Bootstrap:AdminEmail"]?.Trim();
        var password = configuration["Bootstrap:AdminPassword"];

        if (
            string.IsNullOrWhiteSpace(name)
            || name.Length > 100
            || name.Contains('\0')
            || string.IsNullOrWhiteSpace(email)
            || email.Length > 254
            || email.Contains('\0')
            || !new EmailAddressAttribute().IsValid(email)
            || string.IsNullOrWhiteSpace(password)
            || password.Length < 12
            || password.Length > 256
        )
        {
            throw new InvalidOperationException(
                "Valid initial administrator credentials are required."
            );
        }

        var admin = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            Name = name,
            Email = email,
            UserName = email,
            EmailConfirmed = true,
            IsActive = true,
            LockoutEnabled = true,
        };

        EnsureSuccess(await users.CreateAsync(admin, password));

        EnsureSuccess(await users.AddToRoleAsync(admin, AppRoles.Admin));

        await transaction.CommitAsync();

        Console.WriteLine("Database initialized and first administrator created.");
    }

    private static void EnsureSuccess(IdentityResult result)
    {
        if (!result.Succeeded)
        {
            throw new InvalidOperationException(
                string.Join(", ", result.Errors.Select(error => error.Code))
            );
        }
    }
}
