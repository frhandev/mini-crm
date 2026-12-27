using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using MiniCrm.Api.Authentication;
using MiniCrm.Infrastructure.Customers;
using MiniCrm.Infrastructure.Identity;
using MiniCrm.Infrastructure.Persistence;
using MiniCrm.Infrastructure.Quotations;
using MiniCrm.Infrastructure.Settings;
using MiniCrm.Infrastructure.Users;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllersWithViews(options =>
{
    options.Filters.Add(new AutoValidateAntiforgeryTokenAttribute());
});

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");

if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException("ConnectionStrings:DefaultConnection is not configured.");
}

builder.Services.AddDbContext<ApplicationDbContext>(options =>
{
    options.UseNpgsql(connectionString);
});

builder.Services.AddCrmAuthentication();

builder.Services.AddScoped<CustomerService>();
builder.Services.AddScoped<QuotationService>();
builder.Services.AddScoped<UserManagementService>();
builder.Services.AddScoped<CompanySettingsService>();

var app = builder.Build();

if (app.Configuration.GetValue<bool>("seed-dev-users"))
{
    if (!app.Environment.IsDevelopment())
    {
        throw new InvalidOperationException("Development account seeding is not allowed.");
    }

    await DevelopmentIdentitySeeder.SeedAsync(app.Services, app.Configuration);

    return;
}

app.UseExceptionHandler();
app.UseHttpsRedirection();

StaticFileOptions? frontendFiles = null;

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();

    var frontendPath = Path.GetFullPath(
        Path.Combine(app.Environment.ContentRootPath, "../../frontend/dist")
    );

    if (File.Exists(Path.Combine(frontendPath, "index.html")))
    {
        frontendFiles = new StaticFileOptions
        {
            FileProvider = new PhysicalFileProvider(frontendPath),
        };

        app.UseStaticFiles(frontendFiles);
    }
}

app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers().RequireAuthorization(AuthenticationConfiguration.CrmUserPolicy);

if (app.Environment.IsDevelopment())
{
    app.MapGet("/api/auth/admin-check", () => Results.Ok(new { authorized = true }))
        .RequireAuthorization(AuthenticationConfiguration.CrmUserPolicy)
        .RequireAuthorization(new AuthorizeAttribute { Roles = AppRoles.Admin });

    if (frontendFiles is not null)
    {
        foreach (
            var route in new[]
            {
                "/",
                "/login",
                "/dashboard",
                "/customers/{*path:nonfile}",
                "/quotations/{*path:nonfile}",
                "/users",
                "/settings",
                "/activity",
                "/profile",
                "/403",
                "/404",
                "/error",
            }
        )
        {
            app.MapFallbackToFile(route, "index.html", frontendFiles).AllowAnonymous();
        }
    }
}

app.Run();
