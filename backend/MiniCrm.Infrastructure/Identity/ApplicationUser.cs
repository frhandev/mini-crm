using Microsoft.AspNetCore.Identity;

namespace MiniCrm.Infrastructure.Identity;

public sealed class ApplicationUser : IdentityUser<Guid>
{
    public string Name { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}
