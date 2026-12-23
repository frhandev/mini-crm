using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using MiniCrm.Infrastructure.Identity;
using MiniCrm.Infrastructure.Persistence;

namespace MiniCrm.Api.Authentication;

public static class AuthenticationConfiguration
{
    public const string CrmUserPolicy = "CrmUser";
    public const string LoginRatePolicy = "LoginRate";

    public static IServiceCollection AddCrmAuthentication(this IServiceCollection services)
    {
        services
            .AddIdentity<ApplicationUser, IdentityRole<Guid>>(options =>
            {
                options.User.RequireUniqueEmail = true;

                options.Password.RequiredLength = 12;
                options.Password.RequireDigit = true;
                options.Password.RequireUppercase = true;
                options.Password.RequireLowercase = true;
                options.Password.RequireNonAlphanumeric = true;

                options.Lockout.AllowedForNewUsers = true;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddEntityFrameworkStores<ApplicationDbContext>();

        services.ConfigureApplicationCookie(options =>
        {
            options.Cookie.Name = "__Host-MiniCrm.Session";
            options.Cookie.HttpOnly = true;
            options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
            options.Cookie.SameSite = SameSiteMode.Strict;
            options.Cookie.Path = "/";
            options.Cookie.IsEssential = true;

            options.ExpireTimeSpan = TimeSpan.FromHours(8);
            options.SlidingExpiration = false;

            options.Events.OnRedirectToLogin = context =>
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;

                return Task.CompletedTask;
            };

            options.Events.OnRedirectToAccessDenied = context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;

                return Task.CompletedTask;
            };

            options.Events.OnValidatePrincipal = async context =>
            {
                var singnInManager = context.HttpContext.RequestServices.GetRequiredService<
                    SignInManager<ApplicationUser>
                >();

                var user = await singnInManager.ValidateSecurityStampAsync(context.Principal);

                if (user is null || !user.IsActive)
                {
                    context.RejectPrincipal();

                    await context.HttpContext.SignOutAsync(IdentityConstants.ApplicationScheme);

                    return;
                }

                var principal = await singnInManager.CreateUserPrincipalAsync(user);

                context.ReplacePrincipal(principal);
                context.ShouldRenew = false;
            };
        });

        services
            .AddAuthorizationBuilder()
            .AddPolicy(CrmUserPolicy, policy =>
            {
                policy.RequireAuthenticatedUser();

                policy.RequireRole(AppRoles.Admin, AppRoles.SalesEmployee);
            });

        services.AddAntiforgery(options =>
        {
            options.HeaderName = "X-CSRF-TOKEN";

            options.Cookie.Name = "__Host-MiniCrm.Antiforgery";
            options.Cookie.HttpOnly = true;
            options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
            options.Cookie.SameSite = SameSiteMode.Strict;
            options.Cookie.Path = "/";
        });

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            options.AddPolicy(LoginRatePolicy, context =>
                RateLimitPartition.GetFixedWindowLimiter(
                    context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = 20,
                        Window = TimeSpan.FromMinutes(1),
                        QueueLimit = 0,
                    }
                )
            );
        });

        return services;
    }
}
