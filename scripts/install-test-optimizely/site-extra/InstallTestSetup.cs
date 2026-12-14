using EPiServer.Cms.UI.AspNetIdentity;
using EPiServer.Data;
using EPiServer.Framework;
using EPiServer.Framework.Initialization;
using EPiServer.ServiceLocation;
using Microsoft.AspNetCore.Identity;

namespace InstallTest;

/// <summary>
/// Install test scaffolding (US-1238), not package setup: lets the CMS create its schema in the
/// empty SQL Server database, and seeds an administrator and an editor from INSTALL_TEST_USER / INSTALL_TEST_PASSWORD
/// so the test can log in (the template's /Util/Register only answers local requests).
/// </summary>
[InitializableModule]
[ModuleDependency(typeof(EPiServer.Web.InitializationModule))]
public sealed class InstallTestSetup : IConfigurableModule
{
    public void ConfigureContainer(ServiceConfigurationContext context)
    {
        context.Services.Configure<DataAccessOptions>(o => { o.CreateDatabaseSchema = true; o.UpdateDatabaseSchema = true; });
        context.Services.AddHostedService<SeedEditor>();
    }

    public void Initialize(InitializationEngine context) { }

    public void Uninitialize(InitializationEngine context) { }
}

internal sealed class SeedEditor(IHostApplicationLifetime lifetime, IServiceScopeFactory scopes, IConfiguration configuration, ILogger<SeedEditor> logger) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        // After startup: the CMS creates its schema while starting.
        lifetime.ApplicationStarted.Register(() => _ = SeedAsync());
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    private async Task SeedAsync()
    {
        using var scope = scopes.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        var name = configuration["INSTALL_TEST_USER"]!;
        // The administrator: WebAdmins maps to CmsEditors and CmsAdmins in the template's appsettings.json.
        await SeedUserAsync(users, roles, name, "WebAdmins");
        // An ordinary editor (Epic 1309): may see the dashboard but not change the report settings.
        await SeedUserAsync(users, roles, $"{name}-editor", "WebEditors");
    }

    private async Task SeedUserAsync(UserManager<ApplicationUser> users, RoleManager<IdentityRole> roles, string name, string role)
    {
        if (await users.FindByNameAsync(name) is not null)
        {
            logger.LogInformation("Install test: {User} exists.", name);
            return;
        }
        if (!await roles.RoleExistsAsync(role))
            await roles.CreateAsync(new IdentityRole(role));
        var user = new ApplicationUser { UserName = name, Email = $"{name}@example.com", IsApproved = true };
        var result = await users.CreateAsync(user, configuration["INSTALL_TEST_PASSWORD"]!);
        if (result.Succeeded)
            result = await users.AddToRoleAsync(user, role);
        logger.LogInformation("Install test: {User} seeded in {Role}: {Result}", name, role,
            result.Succeeded ? "yes" : string.Join("; ", result.Errors.Select(e => e.Description)));
    }
}
