using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using MiniCrm.Application.Users;
using MiniCrm.Infrastructure.Identity;
using MiniCrm.Infrastructure.Persistence;
using Npgsql;

namespace MiniCrm.Infrastructure.Users;

public sealed class UserManagementService(
    ApplicationDbContext db,
    UserManager<ApplicationUser> users
)
{
    private const long UserManagementLockKey = 904001;

    public async Task<IReadOnlyList<UserResponse>> ListAsync(CancellationToken ct)
    {
        return await (
            from user in db.Users.AsNoTracking()
            join userRole in db.UserRoles on user.Id equals userRole.UserId
            join role in db.Roles on userRole.RoleId equals role.Id
            where role.Name == AppRoles.Admin || role.Name == AppRoles.SalesEmployee
            orderby user.Name, user.Id
            select new UserResponse(
                user.Id,
                user.Name,
                user.Email!,
                role.Name == AppRoles.Admin,
                user.IsActive
            )
        ).ToListAsync(ct);
    }

    public async Task<UserWriteResult> CreateAsync(
        Guid actorId,
        CreateUserRequest request,
        CancellationToken ct
    )
    {
        var name = request.Name.Trim();
        var email = request.Email.Trim();

        if (
            !ValidFields(name, email)
            || request.Admin is null
            || string.IsNullOrWhiteSpace(request.Password)
        )
        {
            return Fail(UserWriteError.InvalidInput);
        }

        return await ExecuteWriteAsync(
            actorId,
            async actor =>
            {
                if (await users.FindByEmailAsync(email) is not null)
                {
                    return Fail(UserWriteError.DuplicateEmail);
                }

                var user = new ApplicationUser
                {
                    Id = Guid.NewGuid(),
                    Name = name,
                    Email = email,
                    UserName = email,
                    IsActive = true,
                    EmailConfirmed = false,
                    LockoutEnabled = true,
                };

                var created = await users.CreateAsync(user, request.Password);

                if (!created.Succeeded)
                {
                    return MapFailure(created);
                }

                var role = request.Admin.Value ? AppRoles.Admin : AppRoles.SalesEmployee;

                var assigned = await users.AddToRoleAsync(user, role);

                if (!assigned.Succeeded)
                {
                    return MapFailure(assigned);
                }

                return UserWriteResult.Success(Map(user, request.Admin.Value));
            },
            ct
        );
    }

    public async Task<UserWriteResult> UpdateAsync(
        Guid actorId,
        Guid id,
        UpdateUserRequest request,
        CancellationToken ct
    )
    {
        var name = request.Name.Trim();
        var email = request.Email.Trim();

        if (id == Guid.Empty || !ValidFields(name, email) || request.Admin is null)
        {
            return Fail(UserWriteError.InvalidInput);
        }

        return await ExecuteWriteAsync(
            actorId,
            async actor =>
            {
                var user = await users.FindByIdAsync(id.ToString());

                if (user is null)
                {
                    return Fail(UserWriteError.NotFound);
                }

                var roles = await users.GetRolesAsync(user);

                if (!ValidRoles(roles))
                {
                    return Fail(UserWriteError.Conflict);
                }

                var wasAdmin = roles.Contains(AppRoles.Admin);
                var nextAdmin = request.Admin.Value;

                if (user.Id == actor.Id && !nextAdmin)
                {
                    return Fail(UserWriteError.SelfRoleChange);
                }

                if (
                    user.IsActive
                    && wasAdmin
                    && !nextAdmin
                    && !await HasOtherActiveAdminAsync(user.Id, ct)
                )
                {
                    return Fail(UserWriteError.LastActiveAdmin);
                }

                var existing = await users.FindByEmailAsync(email);

                if (existing is not null && existing.Id != user.Id)
                {
                    return Fail(UserWriteError.DuplicateEmail);
                }

                user.Name = name;

                if (!string.Equals(user.Email, email, StringComparison.Ordinal))
                {
                    user.Email = email;
                    user.UserName = email;
                    user.EmailConfirmed = false;
                }

                var updated = await users.UpdateAsync(user);

                if (!updated.Succeeded)
                {
                    return MapFailure(updated);
                }

                if (wasAdmin != nextAdmin)
                {
                    var oldRole = wasAdmin ? AppRoles.Admin : AppRoles.SalesEmployee;

                    var newRole = nextAdmin ? AppRoles.Admin : AppRoles.SalesEmployee;

                    var removed = await users.RemoveFromRoleAsync(user, oldRole);

                    if (!removed.Succeeded)
                    {
                        return MapFailure(removed);
                    }

                    var assigned = await users.AddToRoleAsync(user, newRole);

                    if (!assigned.Succeeded)
                    {
                        return MapFailure(assigned);
                    }

                    var stamp = await users.UpdateSecurityStampAsync(user);

                    if (!stamp.Succeeded)
                    {
                        return MapFailure(stamp);
                    }
                }

                return UserWriteResult.Success(Map(user, nextAdmin));
            },
            ct
        );
    }

    public async Task<UserWriteResult> DeactivateAsync(Guid actorId, Guid id, CancellationToken ct)
    {
        if (id == Guid.Empty)
        {
            return Fail(UserWriteError.InvalidInput);
        }

        return await ExecuteWriteAsync(
            actorId,
            async actor =>
            {
                var user = await users.FindByIdAsync(id.ToString());

                if (user is null)
                {
                    return Fail(UserWriteError.NotFound);
                }

                if (user.Id == actor.Id)
                {
                    return Fail(UserWriteError.SelfDeactivation);
                }

                var roles = await users.GetRolesAsync(user);

                if (!ValidRoles(roles))
                {
                    return Fail(UserWriteError.Conflict);
                }

                var isAdmin = roles.Contains(AppRoles.Admin);

                if (!user.IsActive)
                {
                    return UserWriteResult.Success(Map(user, isAdmin));
                }

                if (isAdmin && !await HasOtherActiveAdminAsync(user.Id, ct))
                {
                    return Fail(UserWriteError.LastActiveAdmin);
                }

                user.IsActive = false;

                var updated = await users.UpdateAsync(user);

                if (!updated.Succeeded)
                {
                    return MapFailure(updated);
                }

                var stamp = await users.UpdateSecurityStampAsync(user);

                if (!stamp.Succeeded)
                {
                    return MapFailure(stamp);
                }

                return UserWriteResult.Success(Map(user, isAdmin));
            },
            ct
        );
    }

    private async Task<UserWriteResult> ExecuteWriteAsync(
        Guid actorId,
        Func<ApplicationUser, Task<UserWriteResult>> operation,
        CancellationToken ct
    )
    {
        // Capture the authentication-time snapshot, if tracked.
        var authenticatedActor = db
            .ChangeTracker.Entries<ApplicationUser>()
            .FirstOrDefault(entry => entry.Entity.Id == actorId);

        var authenticatedStamp = authenticatedActor?.Entity.SecurityStamp;

        await using var transaction = await db.Database.BeginTransactionAsync(
            System.Data.IsolationLevel.ReadCommitted,
            ct
        );

        try
        {
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT pg_advisory_xact_lock({UserManagementLockKey})",
                ct
            );

            // Authentication may have populated the change tracker
            // before this request acquired the database lock.
            var actor = await db
                .Users.AsNoTracking()
                .SingleOrDefaultAsync(user => user.Id == actorId, ct);

            if (actor is null || !actor.IsActive)
            {
                return Fail(UserWriteError.Unauthorized);
            }

            if (
                authenticatedActor is not null
                && !string.Equals(authenticatedStamp, actor.SecurityStamp, StringComparison.Ordinal)
            )
            {
                return Fail(UserWriteError.Unauthorized);
            }

            // Read role membership directly from the database.
            var actorRoles = await (
                from userRole in db.UserRoles.AsNoTracking()
                join role in db.Roles.AsNoTracking() on userRole.RoleId equals role.Id
                where userRole.UserId == actorId
                select role.Name
            ).ToListAsync(ct);

            if (actorRoles.Count != 1 || !actorRoles.Contains(AppRoles.Admin))
            {
                return Fail(UserWriteError.Forbidden);
            }

            // No pending writes exist at this point.
            // Discard authentication-time tracked entities so that
            // subsequent Identity operations load current records.
            db.ChangeTracker.Clear();

            var result = await operation(actor);

            if (result.Error != UserWriteError.None)
            {
                return result;
            }

            await transaction.CommitAsync(ct);

            return result;
        }
        catch (DbUpdateConcurrencyException)
        {
            return Fail(UserWriteError.Conflict);
        }
        catch (DbUpdateException exception)
            when (exception.InnerException
                    is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } postgres
                && postgres.ConstraintName is "EmailIndex" or "UserNameIndex"
            )
        {
            return Fail(UserWriteError.DuplicateEmail);
        }
    }

    private Task<bool> HasOtherActiveAdminAsync(Guid excludedId, CancellationToken ct)
    {
        return (
            from user in db.Users
            join userRole in db.UserRoles on user.Id equals userRole.UserId
            join role in db.Roles on userRole.RoleId equals role.Id
            where user.Id != excludedId && user.IsActive && role.Name == AppRoles.Admin
            select user.Id
        ).AnyAsync(ct);
    }

    private static bool ValidRoles(IList<string> roles)
    {
        return roles.Count == 1
            && (roles.Contains(AppRoles.Admin) || roles.Contains(AppRoles.SalesEmployee));
    }

    private static bool ValidFields(string name, string email)
    {
        return !string.IsNullOrWhiteSpace(name)
            && name.Length <= 100
            && !name.Contains('\0')
            && !string.IsNullOrWhiteSpace(email)
            && email.Length <= 254
            && !email.Contains('\0');
    }

    private static UserResponse Map(ApplicationUser user, bool admin)
    {
        return new UserResponse(user.Id, user.Name, user.Email!, admin, user.IsActive);
    }

    private static UserWriteResult Fail(UserWriteError error)
    {
        return UserWriteResult.Failure(error);
    }

    private static UserWriteResult MapFailure(IdentityResult result)
    {
        if (result.Errors.Any(error => error.Code is "DuplicateEmail" or "DuplicateUserName"))
        {
            return Fail(UserWriteError.DuplicateEmail);
        }

        if (result.Errors.Any(error => error.Code == "ConcurrencyFailure"))
        {
            return Fail(UserWriteError.Conflict);
        }

        if (
            result.Errors.Any(error =>
                error.Code.StartsWith("Password", StringComparison.Ordinal)
                || error.Code is "InvalidEmail" or "InvalidUserName"
            )
        )
        {
            return Fail(UserWriteError.InvalidInput);
        }

        return Fail(UserWriteError.Conflict);
    }
}
